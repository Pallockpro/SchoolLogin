#!/usr/bin/env python3
"""
Multiplayer server for Chase's Crafting.

    python server.py                 start it (Python 3.8 or newer)
    python server.py --port 25565    use another port on this computer
    python server.py --yes           download Cloudflare's program without asking, if it is missing
    python server.py --local         only for this computer and your own Wi-Fi
    python server.py --address A:P   use your own tunnel instead (the server hands out the game itself)
    python server.py --forget NAME   let NAME choose a new password

While it runs, the Multiplayer button shows up on the GitHub page of the game. For that it
  1. opens a free https address with Cloudflare's program "cloudflared" (it asks before downloading it),
  2. saves that address in your GitHub repository, in a branch of its own called "server-address",
     where the page looks it up. GitHub may ask you to log in the first time.

What it does: accounts, Minecraft skins, who is online, who is in whose world, chat,
and passing messages between the players of one world. The world itself runs in the
game of whoever opened it. Everybody's worlds are saved here, one folder per account,
so they are there on every device; the browser keeps a copy for when this is off.

Accounts, skins and worlds are kept in the folder "server-data" next to this file.
Copy that folder to make a backup.
Passwords never reach this server: the game proves that it knows the password instead.
"""
import argparse, asyncio, base64, collections, gzip, hashlib, hmac, json, os, platform, re, secrets, shutil, socket
import struct, subprocess, sys, threading, time, urllib.request, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
BRANCH = "server-address"                    # where the address of the running server is kept on GitHub
PORT = 25565
VERSION = 1
GAME_FILES = re.compile(r"^(index\.html|(css|js|fonts|audio)/[A-Za-z0-9_./-]+)$")
MIME = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".png": "image/png"}
NAME = re.compile(r"^[A-Za-z0-9_]{3,16}$")
HEX = re.compile(r"^[0-9a-f]+$")
MAX_PLAYERS = 12
TOKEN_DAYS = 90
HOST_GRACE = 25          # seconds a world waits for its host to come back
SKIN_BYTES = 40_000
WORLD_ID = re.compile(r"^[a-z0-9]{4,30}$")
WORLD_BYTES = 24_000_000                     # biggest single world, packed


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


class Refuse(Exception):
    """Something the player should be told."""


# ----------------------------------------------------------------------------
#  Accounts
# ----------------------------------------------------------------------------
class Accounts:
    def __init__(self, folder):
        self.folder, self.file = folder, os.path.join(folder, "accounts.json")
        self.skins = os.path.join(folder, "skins")
        os.makedirs(self.skins, exist_ok=True)
        self.all, self.dirty = {}, False
        if os.path.exists(self.file):
            with open(self.file, encoding="utf-8") as f:
                self.all = json.load(f)
        self.fails = collections.defaultdict(list)

    def save(self):
        if not self.dirty:
            return
        self.dirty = False
        tmp = self.file + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.all, f, indent=1)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, self.file)   # never leaves a half written file behind

    def get(self, name):
        a = self.all.get(str(name).lower())
        if not a:
            raise Refuse("There is no account with that name.")
        return a

    def create(self, name, salt, rounds, key):
        if not isinstance(name, str) or not NAME.match(name):
            raise Refuse("Names have 3 to 16 letters, numbers or _.")
        old = self.all.get(name.lower())
        if old and old.get("key"):
            raise Refuse("That name is taken. Log in instead, or pick another one.")
        if not (isinstance(salt, str) and HEX.match(salt) and 16 <= len(salt) <= 64 and isinstance(key, str)
                and HEX.match(key) and len(key) == 64 and isinstance(rounds, int) and 1000 <= rounds <= 1_000_000):
            raise Refuse("That did not work. Reload the page and try again.")
        a = old or {"skin": "", "slim": False, "made": int(time.time())}
        a.update(name=name, salt=salt, rounds=rounds, key=key, tokens={})
        self.all[name.lower()] = a
        self.dirty = True
        return a

    def slow_down(self, name):
        now, f = time.time(), self.fails[name.lower()]
        f[:] = [t for t in f if now - t < 60]
        if len(f) >= 6:
            raise Refuse("Too many tries. Wait a minute.")

    def prove(self, name, nonce, proof):
        """The game sends clientKey XOR HMAC(key, nonce). Only someone with the password can make that."""
        self.slow_down(name)
        a = self.get(name)
        try:
            p, k = bytes.fromhex(proof), bytes.fromhex(a["key"])
            mask = hmac.new(k, (nonce + a["name"].lower()).encode(), hashlib.sha256).digest()
            good = len(p) == 32 and hmac.compare_digest(hashlib.sha256(bytes(x ^ y for x, y in zip(p, mask))).digest(), k)
        except (ValueError, TypeError):
            good = False
        if not good:
            self.fails[name.lower()].append(time.time())
            raise Refuse("Wrong password.")
        return a

    def new_token(self, a):
        t, now = secrets.token_hex(24), int(time.time())
        a["tokens"] = {k: v for k, v in sorted(a["tokens"].items(), key=lambda q: -q[1])[:9] if v > now}
        a["tokens"][hashlib.sha256(t.encode()).hexdigest()] = now + TOKEN_DAYS * 86400
        self.dirty = True
        return t

    def by_token(self, name, token):
        a = self.all.get(str(name).lower())
        if not a or a["tokens"].get(hashlib.sha256(str(token).encode()).hexdigest(), 0) < time.time():
            raise Refuse("again")
        return a

    def set_skin(self, a, png, slim):
        path = os.path.join(self.skins, a["name"].lower() + ".png")
        if png:
            clean = clean_skin(png)
            with open(path + ".tmp", "wb") as f:
                f.write(clean)
            os.replace(path + ".tmp", path)
            a["skin"] = hashlib.sha256(clean).hexdigest()[:12]
        else:
            a["skin"] = ""
        a["slim"] = bool(slim)
        self.dirty = True


def clean_skin(data):
    """Accepts exactly one kind of picture, 64x64 with 8 bits per channel, and rebuilds it from its pixels only."""
    bad = Refuse("That is not a Minecraft skin (a 64x64 PNG).")
    if len(data) > SKIN_BYTES or data[:8] != b"\x89PNG\r\n\x1a\n":
        raise bad
    at, head, body = 8, None, b""
    while at + 12 <= len(data):
        n, kind = struct.unpack(">I4s", data[at:at + 8])
        part = data[at + 8:at + 8 + n]
        if len(part) != n or data[at + 8 + n:at + 12 + n] != struct.pack(">I", zlib.crc32(kind + part)):
            raise bad
        if kind == b"IHDR":
            head = part
        elif kind == b"IDAT":
            body += part
        elif kind == b"IEND":
            break
        at += 12 + n
    if not head or len(head) != 13:
        raise bad
    w, h, depth, colour, _, _, lace = struct.unpack(">IIBBBBB", head)
    if (w, h, depth, lace) != (64, 64, 8, 0) or colour not in (2, 6):
        raise bad
    size = (64 * (4 if colour == 6 else 3) + 1) * 64
    try:
        z = zlib.decompressobj()
        raw = z.decompress(body, size + 1)
    except zlib.error:
        raise bad
    if len(raw) != size:
        raise bad
    chunk = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
    return data[:8] + chunk(b"IHDR", head) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


# ----------------------------------------------------------------------------
#  Saved worlds
# ----------------------------------------------------------------------------
class Worlds:
    """One folder per account with an index. Every world has a number, rev, that goes up with each save.
    Whoever saves says which rev they started from, so an old copy can never overwrite newer play.
    The version before the newest one stays next to it as <id>.old."""

    def __init__(self, folder):
        self.folder, self.known = os.path.join(folder, "worlds"), {}
        os.makedirs(self.folder, exist_ok=True)
        f = os.path.join(folder, "server-id")
        if not os.path.exists(f):
            write_safely(f, secrets.token_hex(8).encode())
        with open(f, encoding="ascii") as q:
            self.id = q.read().strip()

    def path(self, a, *more):
        return os.path.join(self.folder, "of-" + a["name"].lower(), *more)      # "con" or "nul" alone are no folder names on Windows

    def index(self, a):
        k = a["name"].lower()
        if k not in self.known:
            try:
                with open(self.path(a, "index.json"), encoding="utf-8") as f:
                    self.known[k] = json.load(f)
            except FileNotFoundError:
                self.known[k] = {"worlds": {}, "gone": {}}
        return self.known[k]

    def keep(self, a):
        os.makedirs(self.path(a), exist_ok=True)
        write_safely(self.path(a, "index.json"), json.dumps(self.index(a)).encode())

    def about(self, a):
        x = self.index(a)
        return {"server": self.id, "worlds": list(x["worlds"].values()), "gone": list(x["gone"])}

    def put(self, a, wid, base, meta, data):
        x = self.index(a)
        old = x["worlds"].get(wid)
        if (old["rev"] if old else 0) != base:
            return 409, {"rev": old["rev"] if old else 0}
        if len(data) > WORLD_BYTES:
            return 413, {"why": "This world is too big to save on the server."}
        total = sum(w["size"] for k, w in x["worlds"].items() if k != wid) + len(data)
        if total > CONFIG.world_limit * 1_000_000 or (not old and len(x["worlds"]) >= 200):
            return 413, {"why": "Your account is full. Delete a world you no longer need."}
        if shutil.disk_usage(self.folder).free < 500_000_000:
            return 413, {"why": "The computer of the server is running out of space."}
        os.makedirs(self.path(a), exist_ok=True)
        f = self.path(a, wid + ".world")
        if os.path.exists(f):
            os.replace(f, self.path(a, wid + ".old"))
        write_safely(f, data)
        num = lambda k, d=0: int(meta[k]) if isinstance(meta.get(k), (int, float)) else d
        shot = meta.get("shot")
        x["worlds"][wid] = {
            "id": wid, "name": clean_name(meta.get("name")), "named": num("named"), "kind": "2d" if meta.get("kind") == "2d" else "3d",
            "mode": "creative" if meta.get("mode") == "creative" else "survival", "seed": num("seed"), "gen": num("gen", 1), "created": num("created"),
            "played": num("played"), "day": num("day", 1), "rev": base + 1, "size": len(data), "sum": hashlib.sha256(data).hexdigest()[:16],
            "shot": shot if isinstance(shot, str) and len(shot) < 80_000 and re.match(r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$", shot) else ""}
        x["gone"].pop(wid, None)
        self.keep(a)
        return 200, {"rev": base + 1}

    def rename(self, a, wid, name, when):
        w = self.index(a)["worlds"].get(wid)
        if not w:
            return 404, {}
        w["name"], w["named"] = clean_name(name), int(when)
        self.keep(a)
        return 200, {"rev": w["rev"]}

    def remove(self, a, wid):
        x = self.index(a)
        if x["worlds"].pop(wid, None):
            x["gone"][wid] = int(time.time())
            for k in sorted(x["gone"], key=x["gone"].get)[:-500]:
                del x["gone"][k]
            self.keep(a)
            for end in (".world", ".old"):
                if os.path.exists(self.path(a, wid + end)):
                    os.remove(self.path(a, wid + end))
        return 200, {}

    def get(self, a, wid):
        w = self.index(a)["worlds"].get(wid)
        if not w or not os.path.exists(self.path(a, wid + ".world")):
            return None
        with open(self.path(a, wid + ".world"), "rb") as f:
            return json.dumps(w).encode() + b"\n" + f.read()


def clean_name(name):
    return re.sub(r"[\x00-\x1f\x7f-\x9f]", " ", str(name or "World")).strip()[:40] or "World"


def write_safely(path, data):
    """Never leaves a half written file behind, whatever happens to this computer."""
    with open(path + ".tmp", "wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(path + ".tmp", path)


# ----------------------------------------------------------------------------
#  One connected player, and one open world
# ----------------------------------------------------------------------------
class Player:
    count = 0

    def __init__(self, server, reader, writer):
        Player.count += 1
        self.id, self.server, self.reader, self.writer = Player.count, server, reader, writer
        self.account, self.room, self.nonce, self.closed = None, None, "", False
        self.heard, self.tokens, self.tokens_at = time.time(), 400.0, time.time()

    @property
    def name(self):
        return self.account["name"] if self.account else ""

    def info(self):
        return {"id": self.id, "name": self.name, "skin": self.account["skin"], "slim": self.account["slim"]}

    # ---- sending
    def raw(self, data, op=1, loose=False):
        if self.closed:
            return
        waiting = self.writer.transport.get_write_buffer_size()
        if loose and waiting > 96_000:
            return               # this one is slow right now: skip positions, a newer one follows anyway
        if waiting > 24_000_000:
            self.drop()
            return
        n = len(data)
        head = bytes([0x80 | op]) + (bytes([n]) if n < 126 else struct.pack(">BH", 126, n) if n < 65536 else struct.pack(">BQ", 127, n))
        self.writer.write(head + data)

    def send(self, **m):
        self.raw(json.dumps(m, separators=(",", ":")).encode())

    def drop(self):
        if not self.closed:
            self.closed = True
            self.writer.close()

    # ---- receiving
    async def frame(self):
        a, b = await self.reader.readexactly(2)
        n = b & 127
        if n == 126:
            n, = struct.unpack(">H", await self.reader.readexactly(2))
        elif n == 127:
            n, = struct.unpack(">Q", await self.reader.readexactly(8))
        if not b & 128 or n > self.limit():
            raise ConnectionError("bad or too big message")
        mask = await self.reader.readexactly(4)
        data = await self.reader.readexactly(n)
        if n:   # undo the masking, all at once
            m = (mask * (n // 4 + 1))[:n]
            data = (int.from_bytes(data, "big") ^ int.from_bytes(m, "big")).to_bytes(n, "big")
        return a >> 7, a & 15, data

    def limit(self):
        return 16_000_000 if self.room and self.room.host is self else 400_000 if self.account else 70_000

    async def messages(self):
        parts, size = [], 0
        while True:
            done, op, data = await self.frame()
            self.heard = time.time()
            if op == 8:
                return
            if op == 9:
                self.raw(data, 10)
            elif op in (0, 1, 2):
                parts.append(data)
                size += len(data)
                if size > self.limit():
                    raise ConnectionError("too big")
                if done:
                    now = time.time()
                    self.tokens = min(400.0, self.tokens + (now - self.tokens_at) * 150)
                    self.tokens_at = now
                    self.tokens -= 1
                    if self.tokens < 0:
                        raise ConnectionError("too many messages")
                    yield b"".join(parts)
                    parts, size = [], 0


class Room:
    def __init__(self, host, title, mode):
        self.key, self.host_name, self.host, self.title, self.mode = host.name.lower(), host.name, host, title, mode
        self.guests, self.timer = {}, None

    def everyone(self):
        return ([self.host] if self.host else []) + list(self.guests.values())

    def tell(self, but=None, **m):
        for p in self.everyone():
            if p is not but:
                p.send(**m)


# ----------------------------------------------------------------------------
#  The server
# ----------------------------------------------------------------------------
class Server:
    def __init__(self, accounts, title, worlds):
        self.accounts, self.title, self.online, self.rooms, self.files, self.worlds = accounts, title, {}, {}, {}, worlds

    async def connection(self, reader, writer):
        try:
            head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 15)
            lines = head.decode("latin-1").split("\r\n")
            method, target, _ = lines[0].split(" ", 2)
            h = {k.strip().lower(): v.strip() for k, _, v in (q.partition(":") for q in lines[1:] if q)}
            path = target.split("?", 1)[0]
            if path == "/play" and "websocket" in h.get("upgrade", "").lower() and h.get("sec-websocket-key"):
                accept = base64.b64encode(hashlib.sha1((h["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
                writer.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n" % accept).encode())
                await self.play(Player(self, reader, writer))
            else:
                if path == "/api/worlds" or path.startswith("/api/worlds/"):
                    await asyncio.wait_for(self.saves(reader, writer, method, path, h), 180)
                else:
                    self.web(writer, method, path, h)
                await asyncio.wait_for(writer.drain(), 180)
        except (asyncio.IncompleteReadError, asyncio.LimitOverrunError, asyncio.TimeoutError, ConnectionError, ValueError, OSError):
            pass
        finally:
            try:
                writer.close()
            except Exception:
                pass

    # ---- saved worlds: GET the list or one world, PUT a new version, POST a new name, DELETE
    async def saves(self, reader, writer, method, path, h):
        def reply(code, body=b"", kind="application/json"):
            body = body if isinstance(body, bytes) else json.dumps(body, separators=(",", ":")).encode()
            text = {200: "OK", 204: "No Content", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict", 413: "Payload Too Large"}[code]
            writer.write(("HTTP/1.1 %d %s\r\nContent-Type: %s\r\nContent-Length: %d\r\nX-Content-Type-Options: nosniff\r\nCache-Control: no-store\r\nConnection: close\r\n"
                          "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, PUT, POST, DELETE\r\nAccess-Control-Allow-Headers: Authorization, X-Base, Content-Type\r\n"
                          "Access-Control-Max-Age: 86400\r\n\r\n" % (code, text, kind, len(body))).encode() + body)
        if method == "OPTIONS":
            return reply(204)
        try:
            name, _, token = h.get("authorization", "").partition(" ")[2].partition(".")
            a = self.accounts.by_token(name, token)
        except (Refuse, KeyError):
            return reply(401, {"why": "Log in again."})
        wid = path[len("/api/worlds/"):]
        if not wid:
            return reply(200, self.worlds.about(a)) if method == "GET" else reply(405, {})
        if not WORLD_ID.match(wid):
            return reply(400, {})
        if method == "GET":
            data = self.worlds.get(a, wid)
            return reply(404, {}) if data is None else reply(200, data, "application/octet-stream")
        if method == "DELETE":
            return reply(*self.worlds.remove(a, wid))
        if method not in ("PUT", "POST"):
            return reply(405, {})
        size = int(h.get("content-length", "0") or 0)
        if size > WORLD_BYTES + 200_000:
            return reply(413, {"why": "This world is too big to save on the server."})
        body = await reader.readexactly(size)
        try:
            meta, _, data = body.partition(b"\n")
            meta = json.loads(meta)
            if method == "POST":
                return reply(*self.worlds.rename(a, wid, meta["name"], meta["named"]))
            return reply(*self.worlds.put(a, wid, int(h.get("x-base", "0")), meta, data))
        except (ValueError, KeyError, TypeError, AttributeError):
            return reply(400, {"why": "That did not work."})

    # ---- web pages
    def web(self, writer, method, path, h):
        def reply(code, kind="text/plain; charset=utf-8", body=b"", **more):
            text = {200: "OK", 204: "No Content", 304: "Not Modified", 404: "Not Found", 405: "Method Not Allowed"}[code]
            extra = "".join("%s: %s\r\n" % (k.replace("_", "-"), v) for k, v in more.items())
            writer.write(("HTTP/1.1 %d %s\r\nContent-Type: %s\r\nContent-Length: %d\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n%s\r\n"
                          % (code, text, kind, len(body), extra)).encode() + (b"" if method == "HEAD" else body))
        if method not in ("GET", "HEAD"):
            return reply(405)
        if path == "/api/status":
            body = {"game": "chases-crafting", "v": VERSION, "name": self.title, "online": len(self.online), "worlds": len(self.rooms), "saves": 1}
            return reply(200, "application/json", json.dumps(body).encode(), Access_Control_Allow_Origin="*", Cache_Control="no-store")
        m = re.match(r"^/skin/([a-z0-9_]{3,16})\.png$", path)
        if m:
            f = os.path.join(self.accounts.skins, m.group(1) + ".png")
            a = self.accounts.all.get(m.group(1))
            if not a or not a.get("skin") or not os.path.exists(f):
                return reply(404)
            with open(f, "rb") as q:
                return reply(200, "image/png", q.read(), Access_Control_Allow_Origin="*", Cache_Control="public, max-age=86400")
        name = path.lstrip("/") or "index.html"
        full = os.path.normpath(os.path.join(HERE, name))
        if not GAME_FILES.match(name) or ".." in name or not full.startswith(HERE + os.sep) or not os.path.isfile(full):
            return reply(404, body=b"Not here.")
        s = os.stat(full)
        tag = '"%x-%x"' % (int(s.st_mtime), s.st_size)
        kind = MIME.get(os.path.splitext(name)[1], "application/octet-stream")
        if h.get("if-none-match") == tag:
            return reply(304, kind, ETag=tag)
        old = self.files.get(name)
        if not old or old[0] != tag:
            with open(full, "rb") as q:
                data = q.read()
            self.files[name] = old = (tag, data, gzip.compress(data, 6) if kind.startswith("text/") else None)
        zipped = old[2] if old[2] and "gzip" in h.get("accept-encoding", "") else None
        more = {"ETag": tag, "Cache_Control": "no-cache"}
        if zipped:
            more["Content_Encoding"] = "gzip"
        reply(200, kind, zipped or old[1], **more)

    # ---- players
    async def play(self, p):
        try:
            async for data in p.messages():
                if data[:1] in (b">", b"~"):
                    self.relay(p, data)
                    continue
                try:
                    m = json.loads(data)
                    self.handle(p, m.get("t"), m)
                    self.accounts.save()     # at once: closing the window must not lose an account
                except Refuse as e:
                    p.send(t="no", why=str(e), of=m.get("t"))
                except (ValueError, AttributeError, KeyError, TypeError):
                    p.send(t="no", why="That did not work.", of="?")
        finally:
            p.closed = True
            self.left(p)

    def relay(self, p, data):
        """">*|text" goes to everyone else in the world, ">7|text" to player 7. "~" marks what may be skipped when slow."""
        r, (to, _, text) = p.room, data[1:].partition(b"|")
        if not r:
            return
        out, loose = b"<%d|" % p.id + text, data[:1] == b"~"
        if to == b"*":
            for q in r.everyone():
                if q is not p:
                    q.raw(out, loose=loose)
        else:
            i = int(to or 0) if to.isdigit() else 0
            q = r.guests.get(i) or (r.host if r.host and (i == 0 or r.host.id == i) else None)
            if q and q is not p:
                q.raw(out, loose=loose)

    def handle(self, p, t, m):
        if t == "ping":
            p.send(t="pong", c=m.get("c"))
        elif t == "salt":
            a = self.accounts.get(m["name"])
            self.accounts.slow_down(a["name"])
            if not a.get("key"):
                raise Refuse("This account needs a new password. Use Create Account.")
            p.nonce = secrets.token_hex(16)
            p.send(t="salt", name=a["name"], salt=a["salt"], rounds=a["rounds"], nonce=p.nonce)
        elif t == "new":
            a = self.accounts.create(m["name"], m["salt"], m["rounds"], m["key"])
            log("new account:", a["name"])
            self.enter(p, a, self.accounts.new_token(a))
        elif t == "proof":
            nonce, p.nonce = p.nonce, ""
            if not nonce:
                raise Refuse("Try again.")
            a = self.accounts.prove(m["name"], nonce, m["proof"])
            self.enter(p, a, self.accounts.new_token(a))
        elif t == "token":
            self.enter(p, self.accounts.by_token(m["name"], m["token"]), None)
        elif not p.account:
            raise Refuse("Log in first.")
        elif t == "who":
            worlds = [{"host": r.host_name, "title": r.title, "mode": r.mode, "n": len(r.everyone()), "max": MAX_PLAYERS} for r in self.rooms.values() if r.host]
            p.send(t="who", worlds=worlds[:50], online=[q.name for q in self.online.values()][:200])
        elif t == "skin":
            self.accounts.set_skin(p.account, base64.b64decode(m.get("png") or "", validate=True), m.get("slim"))
            p.send(t="skin", me=True, **p.info())
            if p.room:
                p.room.tell(p, t="skin", **p.info())
        elif t == "open":
            self.open_world(p, str(m.get("title", ""))[:40], "creative" if m.get("mode") == "creative" else "survival")
        elif t == "join":
            self.join(p, str(m.get("who", "")).strip())
        elif t == "leave":
            self.out(p)
        elif t == "kick":
            if not p.room or p.room.host is not p:
                raise Refuse("Only the host can do that.")
            if m.get("id") in p.room.guests:
                q = p.room.guests[m["id"]]
                q.send(t="shut", why="%s removed you from the world." % p.name)
                self.out(q)
        elif t == "say":
            text = re.sub(r"[\x00-\x1f\x7f]", " ", str(m.get("text", ""))).strip()[:200]
            if text and p.room:
                p.room.tell(t="say", name=p.name, text=text)

    def enter(self, p, a, token):
        key = a["name"].lower()
        if p.account and p.account is not a:
            raise Refuse("Reload the page to switch accounts.")
        old = self.online.get(key)
        if old and old is not p:   # the same person came back, or opened a second window
            old.send(t="shut", why="You logged in somewhere else.", final=True)
            self.left(old)
            old.drop()
        p.account = a
        self.online[key] = p
        p.send(t="in", token=token, **p.info())
        log(a["name"], "is online")

    def open_world(self, p, title, mode):
        r = self.rooms.get(p.name.lower())
        if r and r.host is None:                     # back after a lost connection: everyone is still here
            r.host = p
            r.title, r.mode = title, mode
            if r.timer:
                r.timer.cancel()
            for g in r.guests.values():
                g.send(t="back", host=p.id, members=[q.info() for q in r.everyone() if q is not g])
        elif not r:
            self.out(p)
            r = self.rooms[p.name.lower()] = Room(p, title, mode)
            log(p.name, "opened the world", repr(title))
        r.title, r.mode, p.room = title, mode, r
        p.send(t="opened", me=p.id, members=[g.info() for g in r.guests.values()])

    def join(self, p, who):
        q = self.online.get(who.lower())
        if q is p:
            raise Refuse("That is you. Type the name of a friend.")
        if not q:
            raise Refuse("%s is not online." % who if who.lower() in self.accounts.all else "Nobody is called “%s”." % who[:16])
        r = q.room
        if not r or not r.host:
            raise Refuse("%s is online, but has no open world right now." % q.name)
        if len(r.everyone()) >= MAX_PLAYERS and p.id not in r.guests:
            raise Refuse("That world is full.")
        self.out(p)
        members = [g.info() for g in r.everyone()]
        r.guests[p.id] = p
        p.room = r
        p.send(t="joined", me=p.id, host=r.host.id, title=r.title, mode=r.mode, members=members)
        r.tell(p, t="came", **p.info())
        log(p.name, "joined the world of", r.host_name)

    def out(self, p):
        """Leaves the world this player is in. A host leaving on purpose closes it."""
        r, p.room = p.room, None
        if not r:
            return
        if r.host is p:
            self.shut(r, "%s closed the world." % r.host_name)
        elif r.guests.pop(p.id, None):
            r.tell(t="left", id=p.id, name=p.name)

    def shut(self, r, why):
        self.rooms.pop(r.key, None)
        if r.timer:
            r.timer.cancel()
        for g in list(r.guests.values()):
            g.send(t="shut", why=why)
            g.room = None
        r.guests.clear()

    def left(self, p):
        if p.account and self.online.get(p.name.lower()) is p:
            del self.online[p.name.lower()]
            log(p.name, "went offline")
        r = p.room
        if r and r.host is p:    # a host that lost the connection gets a moment to come back
            p.room, r.host = None, None
            r.tell(t="wait", why="%s lost the connection. Waiting for them to come back..." % r.host_name)
            r.timer = asyncio.get_running_loop().call_later(HOST_GRACE, self.shut, r, "%s did not come back." % r.host_name)
        else:
            self.out(p)

    async def housekeeping(self):
        while True:
            await asyncio.sleep(5)
            now = time.time()
            for p in list(self.online.values()):
                if now - p.heard > 45:
                    p.drop()
                    self.left(p)
                elif now - p.heard > 12:
                    p.raw(b"", 9)


# ----------------------------------------------------------------------------
#  The address to share
# ----------------------------------------------------------------------------
def fetch(url, seconds=6):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "chases-crafting-server"}), timeout=seconds) as r:
        return r.read(20000)


def tunnel_port(address):
    """playit.gg publishes the outside port of a Minecraft tunnel in DNS. Minecraft looks it up by itself, browsers do not."""
    a = json.loads(fetch("https://dns.google/resolve?type=SRV&name=_minecraft._tcp." + address))
    for q in a.get("Answer", []):
        if q.get("type") == 33:
            return int(q["data"].split()[2])
    return None


def check_tunnel(address):
    host, _, port = address.partition(":")
    try:
        port = int(port) if port else tunnel_port(host)
    except Exception:
        port = None
    if not port:
        log("Could not find the outside port of %s. Look it up on playit.gg and start with --address %s:PORT" % (host, host))
        return
    url = "http://%s:%d" % (host, port)
    for wait in (0, 6, 15):
        time.sleep(wait)
        try:
            if json.loads(fetch(url + "/api/status", 8)).get("game") == "chases-crafting":
                log("Your tunnel works. Friends can open:  " + url)
                return
            why = "something else answered there"
        except Exception as e:
            why = str(getattr(e, "reason", e)) or type(e).__name__
    log("Friends cannot reach %s yet (%s)." % (url, why))
    log("  - Is the playit.gg program running, and does its tunnel point to 127.0.0.1:%d?" % CONFIG.port)
    log("  - If it is, that tunnel may only pass real Minecraft traffic. Start this without --address instead.")


# ---- a free https address, so that the GitHub page may talk to this server
def cloudflared(folder):
    """Finds Cloudflare's tunnel program, or downloads it after asking."""
    exe = "cloudflared.exe" if os.name == "nt" else "cloudflared"
    mine = os.path.join(folder, exe)
    found = shutil.which("cloudflared") or (mine if os.path.exists(mine) else None)
    if found:
        return found
    arm = platform.machine().lower() in ("arm64", "aarch64")
    asset = "windows-amd64.exe" if os.name == "nt" else "linux-arm64" if arm else "linux-amd64" if sys.platform.startswith("linux") else None
    if not asset:
        print("Install cloudflared first:  brew install cloudflared")
        return None
    url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-" + asset
    print("\n  Friends reach your server through Cloudflare's free program \"cloudflared\". It is not on this computer yet.")
    print("  Download it now? About 55 MB, from %s" % url)
    while not CONFIG.yes:
        print("  Type y and press Enter to download, or n to play on your own Wi-Fi only: ", end="", flush=True)
        try:
            answer = input().strip().lower()
        except EOFError:
            print()
            return None
        if answer in ("y", "yes"):
            break
        if answer in ("n", "no"):
            return None
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "chases-crafting-server"}), timeout=30) as r, open(mine + ".part", "wb") as f:
            size, got, shown = int(r.headers.get("Content-Length") or 0), 0, -1
            while True:
                block = r.read(1 << 18)
                if not block:
                    break
                f.write(block)
                got += len(block)
                if size and got * 10 // size != shown:
                    shown = got * 10 // size
                    print("  %d%%" % (shown * 10), flush=True)
        if size and got != size:
            raise OSError("the download stopped early")
        os.chmod(mine + ".part", 0o755)
        os.replace(mine + ".part", mine)
        return mine
    except OSError as e:
        print("  The download did not work: %s" % e)
        return None


def publish(address):
    """Puts {"url": ...} into its own branch on GitHub. Your files and the main branch are not touched."""
    git = shutil.which("git")
    if not git or not os.path.isdir(os.path.join(HERE, ".git")):
        return None, "this folder was not made with git clone"
    who = "Chase's Crafting server", "server@localhost"
    env = dict(os.environ, GIT_AUTHOR_NAME=who[0], GIT_AUTHOR_EMAIL=who[1], GIT_COMMITTER_NAME=who[0], GIT_COMMITTER_EMAIL=who[1])

    def run(*a, data=b"", seconds=20):
        q = subprocess.run([git, "-C", HERE] + list(a), input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, timeout=seconds)
        if q.returncode:
            raise OSError((q.stderr.decode(errors="replace").strip().splitlines() or ["git failed"])[-1])
        return q.stdout.decode(errors="replace").strip()
    try:
        m = re.search(r"github\.com[:/]+([^/]+)/([^/]+?)(\.git)?/?$", run("remote", "get-url", "origin"))
        page = "https://%s.github.io/%s/" % (m.group(1).lower(), m.group(2)) if m else None
        blob = run("hash-object", "-w", "--stdin", data=json.dumps({"url": address, "since": int(time.time())}).encode())
        tree = run("mktree", data=("100644 blob %s\tserver.json\n" % blob).encode())
        commit = run("commit-tree", tree, "-m", "Address of the running server")
        run("push", "--quiet", "--force", "origin", "%s:refs/heads/%s" % (commit, BRANCH), seconds=240)   # time enough to log in
        return page, None
    except (OSError, subprocess.SubprocessError) as e:
        return None, str(e)


def open_to_friends(exe, port):
    """Runs the tunnel for as long as the server is on. A tunnel that breaks is opened again, with a new address."""
    while True:
        try:
            proc = subprocess.Popen([exe, "tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:%d" % port], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        except OSError as e:
            log("cloudflared does not start: %s" % e)
            return
        CONFIG.children.append(proc)
        last = ""
        for line in proc.stdout:
            line = line.decode(errors="replace").strip()
            last = line or last
            m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
            if m:
                threading.Thread(target=announce, args=(m.group(0),), daemon=True).start()
                break
        for line in proc.stdout:   # keep reading, or it stops when its output is full
            pass
        if CONFIG.stopping:
            return
        log("The connection to Cloudflare ended (%s). Trying again in 10 seconds." % (last[-120:] or "no reason given"))
        time.sleep(10)


def announce(address):
    for _ in range(12):       # a new address takes a few seconds until it works
        time.sleep(4)
        try:
            if json.loads(fetch(address + "/api/status", 8)).get("game") == "chases-crafting":
                break
        except Exception:
            pass
    else:
        log("The new address does not answer yet: " + address)
    if CONFIG.publish:
        log("Telling your GitHub page where the server is. If GitHub opens a login window, log in there.")
        page, why = publish(address)
        if page:
            log("READY. You and your friends open:  %s  and press Multiplayer." % page)
            log("(The button can take a minute to show up. Everybody uses the same page, you too.)")
            return
        log("Could not save the address on GitHub: %s" % why)
    log("Friends can open this instead:  %s  (it changes every time you start)" % address)


async def main():
    accounts = Accounts(CONFIG.data)
    if CONFIG.forget:
        a = accounts.get(CONFIG.forget)
        a.update(key="", tokens={})
        accounts.dirty = True
        accounts.save()
        print("%s can now pick a new password with Create Account." % a["name"])
        return
    server = Server(accounts, CONFIG.name, Worlds(CONFIG.data))
    exe = None if CONFIG.local or CONFIG.address else cloudflared(CONFIG.data)
    try:
        listener = await asyncio.start_server(server.connection, CONFIG.host, CONFIG.port, limit=64 * 1024)
    except OSError as e:
        print("Port %d is not free (%s).\nIs a Minecraft server or another copy of this running? Close it, or use --port with another number." % (CONFIG.port, e.strerror))
        return
    print("\n  Chase's Crafting server is on. Leave this window open. Ctrl+C stops it.\n")
    log("On this computer:     http://localhost:%d" % CONFIG.port)
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("192.0.2.1", 9))   # sends nothing, only asks which network card would be used
        log("On your own Wi-Fi:    http://%s:%d" % (s.getsockname()[0], CONFIG.port))
        s.close()
    except OSError:
        pass
    if not exe and not CONFIG.local and not CONFIG.address:
        log("FRIENDS CANNOT JOIN YET, and the GitHub page does not show Multiplayer: cloudflared is missing.")
        log("Stop this with Ctrl+C and start it with:  python server.py --yes")
    if CONFIG.address:
        threading.Thread(target=check_tunnel, args=(CONFIG.address,), daemon=True).start()
    if exe:
        log("Opening an address for your friends...")
        threading.Thread(target=open_to_friends, args=(exe, CONFIG.port), daemon=True).start()
    try:
        async with listener:
            await asyncio.gather(listener.serve_forever(), server.housekeeping())
    finally:
        accounts.save()


if __name__ == "__main__":
    q = argparse.ArgumentParser(description="Multiplayer server for Chase's Crafting")
    q.add_argument("--port", type=int, default=PORT, help="port on this computer (default %d)" % PORT)
    q.add_argument("--host", default="0.0.0.0", help="network address to listen on")
    q.add_argument("--address", default="", help="public address of your own tunnel, instead of Cloudflare")
    q.add_argument("--yes", action="store_true", help="download cloudflared without asking, if it is missing")
    q.add_argument("--local", action="store_true", help="only this computer and your own Wi-Fi")
    q.add_argument("--no-publish", dest="publish", action="store_false", help="do not save the address on GitHub")
    q.add_argument("--name", default="Chase's Crafting", help="name shown in the game")
    q.add_argument("--data", default=os.path.join(HERE, "server-data"), help="folder for accounts, skins and worlds")
    q.add_argument("--world-limit", type=int, default=200, metavar="MB", help="space for the worlds of one account (default 200)")
    q.add_argument("--forget", metavar="NAME", help="let this account choose a new password, then quit")
    CONFIG = q.parse_args()
    CONFIG.children, CONFIG.stopping = [], False
    try:
        asyncio.run(main())
    except Refuse as e:
        print(e)
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        CONFIG.stopping = True
        for c in CONFIG.children:
            c.terminate()
        if os.name == "nt" and "PROMPT" not in os.environ and not CONFIG.forget:
            input("Press Enter to close this window.")   # started with a double click: keep the last message readable
