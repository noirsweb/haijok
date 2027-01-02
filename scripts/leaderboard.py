"""Count today's and this week's (from Monday) messages and write both top 10s."""
import json, os, time, urllib.error, urllib.request
from collections import Counter
from datetime import datetime, timedelta, timezone

API = "https://discord.com/api/v10"
INVITE = "haijok"
TZ = timezone(timedelta(hours=8))   # the week starts on Monday midnight UTC+8
# every UTC offset in minutes, so each visitor's day can start at their own midnight
OFFSETS = sorted({h * 60 for h in range(-12, 15)} | {-570, -210, 210, 270, 330, 345, 390, 525, 570, 630, 765})
HIDE = set()                        # user IDs (as text) who don't want to be listed


def get(path, token):
    req = urllib.request.Request(API + path, headers={
        "Authorization": "Bot " + token,
        "User-Agent": "DiscordBot (https://github.com/haijok/haijok.github.io, 1.0)"})
    for _ in range(8):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(float(e.headers.get("Retry-After", 2)) + 0.5)
    raise RuntimeError("Discord kept rate limiting; try again later")


def avatar(a):
    cdn = "https://cdn.discordapp.com/"
    if a.get("avatar"):
        return f"{cdn}avatars/{a['id']}/{a['avatar']}.png?size=128"
    return f"{cdn}embed/avatars/{(int(a['id']) >> 22) % 6}.png"


def main(token, now=None, fetch=get):
    now = now or datetime.now(TZ)
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    monday = start - timedelta(days=start.weekday())
    def snowflake(t):
        return (int(t.timestamp() * 1000) - 1420070400000) << 22
    locals_ = {o: now.astimezone(timezone(timedelta(minutes=o))) for o in OFFSETS}
    starts = {o: snowflake(t.replace(hour=0, minute=0, second=0, microsecond=0)) for o, t in locals_.items()}
    today_id, monday_id = snowflake(start), snowflake(monday)
    first_id = min(monday_id, *starts.values())
    days = {o: Counter() for o in OFFSETS}
    guild = fetch(f"/invites/{INVITE}", token)["guild"]["id"]
    rooms = [c for c in fetch(f"/guilds/{guild}/channels", token) if c["type"] in (0, 2, 5, 13)]   # text, voice chat, news, stage
    rooms += fetch(f"/guilds/{guild}/threads/active", token)["threads"]
    counts, week, names, pics, read = Counter(), Counter(), {}, {}, 0
    for room in rooms:
        after = first_id
        while True:
            try:
                batch = fetch(f"/channels/{room['id']}/messages?limit=100&after={after}", token)
            except urllib.error.HTTPError as e:
                if e.code in (403, 404):   # the bot can't see this channel
                    break
                raise
            read += 1
            for m in batch:
                a = m["author"]
                # only normal messages and replies from people
                if m["type"] not in (0, 19) or a.get("bot") or m.get("webhook_id") or a["id"] in HIDE:
                    continue
                if int(m["id"]) >= monday_id:
                    week[a["id"]] += 1
                for o, since in starts.items():
                    if int(m["id"]) >= since:
                        days[o][a["id"]] += 1
                if int(m["id"]) >= today_id:
                    counts[a["id"]] += 1
                names[a["id"]] = a.get("global_name") or a["username"]
                pics[a["id"]] = avatar(a)
            if len(batch) < 100:
                break
            after = max(int(m["id"]) for m in batch)
    if not read:
        raise RuntimeError("The bot could not read any channel. Check its permissions.")
    def top(c):
        return [{"name": names[u], "avatar": pics[u], "messages": n} for u, n in c.most_common(10)]

    return {"date": start.strftime("%Y-%m-%d"), "updated": now.strftime("%H:%M"),
            "top": top(counts),
            "ts": int(now.timestamp()),
            "days": {str(o): {"date": locals_[o].strftime("%Y-%m-%d"), "top": top(days[o])} for o in OFFSETS},
            "week": {"start": monday.strftime("%Y-%m-%d"), "top": top(week)}}


if __name__ == "__main__":
    token = os.environ.get("DISCORD_TOKEN")
    if not token:
        raise SystemExit("Add the DISCORD_TOKEN secret in repository settings.")
    with open("leaderboard.json", "w", encoding="utf-8") as f:
        json.dump(main(token), f, ensure_ascii=False, indent=1)
