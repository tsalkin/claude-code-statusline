import json,collections,datetime
end=datetime.datetime(2026,12,17,5,13,tzinfo=datetime.timezone.utc); start=end-datetime.timedelta(days=8)
rows=[];seen=set()
for l in open(__import__("os").path.expanduser("~/.claude/pace-band/spend/2026-12.jsonl")):
    r=json.loads(l)
    if r["msg"] in seen: continue
    seen.add(r["msg"])
    ts=datetime.datetime.fromisoformat(r["ts"].replace("Z","+00:00"))
    if start<=ts<end: rows.append((r["session"],r["side"],ts,r["cache_creation_input_tokens"],r["cache_read_input_tokens"],r["model"]))
rows.sort(key=lambda x:(x[0],x[1],x[2]))
prev={};C=collections.Counter();M=collections.Counter()
for s,side,ts,cw,cr,m in rows:
    key=(s,side)
    if cw>=100000 and ts>=end-datetime.timedelta(days=7):
        p=prev.get(key)
        if p is None: k="первый ответ беседы/агента"
        else:
            g=(ts-p[0]).total_seconds()/60
            k="пауза >60 мин" if g>60 else "пауза 5–60 мин" if g>5 else "без паузы (<5 мин)"
            if k=="без паузы (<5 мин)" and p[1]!=m: k="без паузы, смена модели"
        C[k]+=1; M[k]+=cw
    prev[key]=(ts,m)
tot=sum(M.values())
for k,v in C.most_common(): print(f"{k:32} {v:4d} ответов, {M[k]/tot*100:4.0f} % записанных токенов")
