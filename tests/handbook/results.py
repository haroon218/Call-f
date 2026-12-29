#!/usr/bin/env python3
"""Writes the table of tests for the handbook from the logs of the last run. Usage: results.py LOGDIR MARKER > tests.md   (LOGDIR/result has a line "exit suite seconds" for each suite; everything after "--- MARKER" counts)"""
import re, sys
from pathlib import Path
DIR = Path(sys.argv[1]); text = (DIR / "result").read_text().split(f"--- {sys.argv[2]}\n", 1)[1]; last = {m[2]: (int(m[1]), int(m[3])) for m in re.finditer(r"^(\d+) (\S+) (\d+)s", text, re.M)}
AREAS = [
 ("Whole journeys", "whole wholecalls fromchat calllinks modules start ready", "A shop order from the call to the parcel, points and survey; a chat and a call that become tickets; every module sold alone, from the super admin to the agent"),
 ("Calls, queues and phones", "live calls voice native control switchboard phones phoneai carriers health deskphone calltext voices vmtext sdk builder flows wacalls", "Real calls between two telephone systems: menu, queue, hold, transfer, park, listen in, recording, voicemail, desk phones, AI on the phone"),
 ("Auto dialer", "dialer", "All ways to dial, lists, rules, time zones, answering machines"),
 ("Orders, payments, parcels", "orders pay parcels shops moreshops coupons chatsales money", "Orders from five kinds of shops, the confirmation call, payments, couriers"),
 ("Sales", "crm sales quotes bills work files crmlinks nocode kinds", "Contacts, deals, quotes with signature, invoices, own record types, other CRMs"),
 ("Support", "tickets tickettime help", "Emails that become tickets, answer times, help pages, time on tickets"),
 ("Messages and AI", "chat webchat ai whatsapp social social-only meta growth providers", "Inbox, website chat, WhatsApp forms and templates, the AI with several services, opt-out"),
 ("Marketing", "outreach mail mails sendsafe consent sites popups points plans surveys rewards networks netsales channels ads push events pagetests blog search", "Campaigns over all channels, consent, website, blog, coupons, events, rewards, results"),
 ("Team and reports", "planning clock talk reports", "Shifts, leave, time clock, team chat, every report and dashboard"),
 ("Platform and money", "platform billing", "Companies, plans, invoices, balances, prices, sign-up, brand"),
 ("Security and data", "security secure signin privacy bin open hooks", "Rights of each role, companies never meet, sign-in rules, encrypted lines, deletion, recycle bin, interface for programs"),
 ("Every page", "pages", "All pages opened, wide and on a phone, light and dark, without an error")]
seen, rows, total, bad = set(), [], 0, []
for name, l, what in AREAS:
    n = c = 0
    for s in l.split():
        for f in (s + ".py", s + ".cjs"):
            if f not in last: continue
            seen.add(f); n += 1; log = (DIR / (f + ".log")).read_text(errors="replace"); c += len(re.findall(r"^(?:PASS|ok)\b", log, re.M))
            if last[f][0]: bad.append(f)
    total += c; rows.append(f"| {name} | {what} | {n} | {c} |")
left = sorted(set(last) - seen - {"go"}); print("not in an area:", left, "failed:", bad, file=sys.stderr)
print("| Area | What was tried | Programs | Steps that were right |\n|---|---|---|---|"); print("\n".join(rows)); print(f"| **Together** | | **{len(seen)}** | **{total}** |")
print(f"\nBesides these, the unit tests of the server run at each change. {'All programs ended without a mistake.' if not bad else 'Programs that did not end well: ' + ', '.join(bad) + '.'}")
