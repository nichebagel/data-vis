# Standard UTC offset (minutes) of every zone in the boundary file, from this machine's tz database.
# "Standard" is the smaller of the January and July offsets of the coming year, so daylight saving is ignored.
import json, sys, datetime as d, zoneinfo
ids = json.load(sys.stdin)
def off(z, m): return int(d.datetime(2027, m, 10, 12, tzinfo=zoneinfo.ZoneInfo(z)).utcoffset().total_seconds() // 60)
print(json.dumps({z: [min(off(z, 1), off(z, 7)), off(z, 1) != off(z, 7)] for z in ids}))
