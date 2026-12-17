import json,collections,datetime
P={"claude-opus-5-5":(4,20,0.2,5,8),"claude-fable-5-2":(8,40,0.2,10,16),"claude-sonnet-5-5":(2,10,0.1,2.5,4),"claude-haiku-5-5":(0.1,0.5,0.01,0.125,0.2)}
K_NF,K_F,K_CR=14.1,7.6,271.7
end=datetime.datetime(2026,12,17,5,13,tzinfo=datetime.timezone.utc); start=end-datetime.timedelta(days=7)
agg=collections.defaultdict(lambda:collections.Counter()); seen=set()
for l in open(__import__("os").path.expanduser("~/.claude/pace-band/spend/2026-12.jsonl")):
    r=json.loads(l)
    ts=datetime.datetime.fromisoformat(r["ts"].replace("Z","+00:00"))
    if not(start<=ts<end) or r["msg"] in seen: continue
    seen.add(r["msg"]); p=P.get(r["model"])
    if not p: continue
    i,o,cr,c5,c1=p; K=K_F if "fable" in r["model"] else K_NF
    cw_t=r["cache_creation_input_tokens"]
    pin=r["input_tokens"]*i/1e6/K; pout=r["output_tokens"]*o/1e6/K; pcr=r["cache_read_input_tokens"]*cr/1e6/K_CR
    pcw=(r.get("cache_5m",0)*c5+r.get("cache_1h",0)*c1)/1e6/K
    pr="statusline" if "statusline" in r["project"] else "флот"
    for key in (pr,"всё"):
        a=agg[key]; a["all"]+=pin+pout+pcr+pcw; a["in"]+=pin; a["out"]+=pout; a["cr"]+=pcr; a["cw"]+=pcw
        b="cw≥100k" if cw_t>=100000 else "cw 30–100k" if cw_t>=30000 else "cw<30k"
        a[b]+=pcw; a[b+" n"]+=1
        if cw_t>=30000: a["big_side" if r["side"] else "big_main"]+=pcw
for k in ("statusline","всё"):
    a=agg[k]; T=a["all"]
    print(f"== {k}: {T:.1f} п.; выход {a['out']/T*100:.0f} %, запись кэша {a['cw']/T*100:.0f} %, чтение кэша {a['cr']/T*100:.0f} %, вход {a['in']/T*100:.0f} %")
    for b in ("cw≥100k","cw 30–100k","cw<30k"): print(f"   записи {b}: {a[b]/T*100:.0f} % лимита, ответов {a[b+' n']}")
    print(f"   крупные записи (≥30k): основная сессия {a['big_main']/T*100:.0f} %, агенты {a['big_side']/T*100:.0f} %")
