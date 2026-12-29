#!/usr/bin/env python3
"""Fills the pages that the demo company leaves empty, through the interface of the panel, so that the handbook shows them in use. Run it once on a fresh demo database, before collect.cjs."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../call-b/tests"))
from live import api, sql
def add(res, *rows):
    for r in rows:
        try: yield api("admin", "POST", "/r/" + res, r)["id"]
        except Exception as e: print("FAIL", res, r.get("name"), str(e)[:200]); yield None
def one(q): return int(sql(q).split("\n")[0] or 0)
list(add("flow_values", {"name": "delivery_days", "value": "two to three working days", "note": "Said by the parcel flow and the AI"}, {"name": "shop_address", "value": "12 Main Boulevard, Gulberg, Lahore", "note": "Also in the evening message"}, {"name": "delivery_fee", "value": "500 rupees"}))
snd = [api("admin", "POST", "/audio/tts", {"name": n, "text": t, "lang": "en"})["id"] for n, t in (("Welcome", "Welcome to Northwind Living."), ("All agents are busy", "All our colleagues are talking right now. Please stay on the line."), ("Break bell", "It is time for a break."), ("Sofa week", "This week every sofa comes with free delivery."), ("Night message", "We are closed now. Please leave a message, and we call you back in the morning."))]
list(add("hold_music", {"name": "House music", "files": snd[:2], "main": True}, {"name": "Sales offers", "files": snd[3:4], "shuffle": True}))
list(add("conference_rooms", {"name": "Team meeting", "number": "880", "max_people": 20}, {"name": "Suppliers", "number": "881", "pin": "4827", "max_people": 8, "record_calls": True}))
g = one("SELECT id FROM page_groups WHERE company_id=1 LIMIT 1")
list(add("page_times", {"name": "Break at eleven", "group_id": g, "at": "11:00", "days": [1, 2, 3, 4, 5], "audio_id": snd[2]}, {"name": "Closing soon", "group_id": g, "at": "18:45", "days": [1, 2, 3, 4, 5, 6], "say": "We close in fifteen minutes.", "lang": "en"}))
list(add("dial_rules", {"name": "Pakistan", "prefixes": ["92"], "window_start": "10:00", "window_end": "20:00", "days": [1, 2, 3, 4, 5, 6], "max_per_day": 2, "max_per_week": 5}, {"name": "United States", "prefixes": ["1"], "window_start": "08:00", "window_end": "21:00", "days": [1, 2, 3, 4, 5, 6], "max_per_day": 1, "max_per_week": 3}))
list(add("webhooks", {"name": "Orders to the ERP", "url": "http://127.0.0.1:9100/open.png", "events": ["order.confirmed", "order.cancelled"], "enabled": True}))
list(add("data_feeds", {"name": "Contacts for the sheet", "data": "contacts", "days": 90, "personal": True}, {"name": "Messages for Power BI", "data": "messages", "days": 365}))
list(add("ai_actions", {"name": "warranty", "description": "Says how long the warranty of a product still lasts. Use it when a customer asks about a repair.", "url": "https://erp.northwind.example/warranty/{{number}}", "inputs": [{"name": "number", "about": "the number on the invoice"}]}))
ag = one("SELECT min(id) FROM ai_agents WHERE company_id=1");
list(add("ai_routes", {"name": "Showroom visits", "kind": "words", "words": ["visit", "showroom", "appointment"], "agent_id": ag, "note": "The customer wants to see the furniture. Offer a visit first."}, {"name": "Sofa week", "kind": "words", "words": ["sofa", "couch"], "agent_id": ag, "note": "Free delivery for sofas this week."}))
list(add("mail_blocked", {"address": "old.customer@example.com", "why": "hand", "detail": "Asked on the phone to get no more emails"}))
list(add("api_keys", {"name": "Website", "scopes": ["orders", "contacts"]}, {"name": "Accounting", "scopes": ["contacts"]}))
if not one("SELECT count(*) FROM record_types WHERE company_id=1"):
    k = api("admin", "POST", "/record-types", {"name": "Repairs", "one": "repair", "prefix": "RP-", "steps": [{"name": "Waiting"}, {"name": "In the workshop"}, {"name": "Ready", "done": True}], "with_org": True, "fields": [{"name": "Piece", "kind": "choice", "options": ["Sofa", "Bed", "Table", "Lamp"], "in_list": True}, {"name": "Cost", "kind": "number", "in_list": True}, {"name": "Promised for", "kind": "date", "in_list": True}, {"name": "Under warranty", "kind": "yes_no"}]})
    print(str(k)[:200]); key = k.get("key") or sql("SELECT key FROM record_types WHERE company_id=1 LIMIT 1").strip()
    for t in ("Torn seam, Harbor sofa", "Loose leg, Oak dining table", "Lamp does not dim"):
        try: api("admin", "POST", "/r/" + key, {"title": t})
        except Exception as e: print("FAIL", t, str(e)[:200])
list(add("dnc", {"phone": "+923005559901", "reason": "Asked on the phone"}, {"phone": "+923005559902", "reason": "Pressed 9 in a robo call"}, {"phone": "+923005559903", "reason": "Letter from a lawyer"}))
for who, kind, words in (("Maha Qureshi", "copy", "Please send me what you know about me."), ("Imran Siddiqui", "correct", "My address changed.")):
    try: api("admin", "POST", "/data-requests", {"kind": kind, "contacts": [one(f"SELECT id FROM contacts WHERE company_id=1 AND name='{who}' ORDER BY id LIMIT 1")], "words": words})
    except Exception as e: print("FAIL request", str(e)[:200])
try: api("ayesha", "POST", "/email/send", {"ids": [one("SELECT min(id) FROM contacts WHERE company_id=1")], "subject": "Your fabric samples", "text": "Hi {{first_name}},\n\nyour samples are on the way. They arrive on Thursday."})
except Exception as e: print("FAIL email", str(e)[:200])
print("filled")
from live import http_
import urllib.parse
for w, n in (("assembly service", 5), ("gift card", 3), ("leather care", 2), ("pick up in the shop", 2)):  # what readers look for in vain
    for _ in range(n): http_("GET", "/help/northwind-living/search?q=" + urllib.parse.quote(w))
