"""calc.js とは別の書き方（月ごとの集合と分数）で税金を出し、試験/test.js から突き合わせる。標準入力に条件のJSON、標準出力に税金の合計。"""
import json,sys
from fractions import Fraction as Q
def ctrl(n): return sum(400000 if i<20 else 700000 for i in range(n))
def tax(amount,ded):
    t=int(max(0,Q(amount-ded,2)))//1000*1000; s=Q(0); lo=0
    for hi,p in((1950000,5),(3300000,10),(6950000,20),(9000000,23),(18000000,33),(40000000,40),(10**15,45)):
        s+=max(0,min(t,hi)-lo)*Q(p,100); lo=hi
    return int(s*Q(1021,1000))+int(Q(t*6,100))//100*100+int(Q(t*4,100))//100*100
def solve(d,k):
    D=set(range(d["from"]*12,d["to"]*12)); K=set(range(k["from"]*12,k["to"]*12))
    if d["at"]==k["at"]: return tax(d["amount"]+k["amount"],max(800000,ctrl(len(D|K)//12)))
    (f,F),(s,S)=((d,D),(k,K)) if d["at"]<k["at"] else ((k,K),(d,D))
    look=range(s["at"]-(9 if f is d else 19),s["at"])
    df=max(800000,ctrl(len(F)//12)); ds=ctrl(len(S)//12)
    if f["at"] in look:
        if f["amount"]<df:
            a=f["amount"]; n=a//400000 if a<=8000000 else 20+(a-8000000)//700000
            F={m for m in F if m<f["from"]*12+n*12}
        ds-=ctrl(len(F&S)//12)
    return tax(f["amount"],df)+tax(s["amount"],max(800000,ds))
print(json.dumps([solve(*x) for x in json.load(sys.stdin)]))
