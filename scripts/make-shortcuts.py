#!/usr/bin/env python3
# Сборка команд iPhone («Команды») для записи воды с экрана «Домой».
# Каждая команда при добавлении один раз спрашивает личную ссылку с сайта (раздел «Вода»),
# затем по нажатию вызывает функцию quick-log и показывает уведомление «Сегодня … из … мл».
# Запуск на Mac: python3 scripts/make-shortcuts.py  → подписанные файлы в public/shortcuts/
import os, plistlib, subprocess, sys, tempfile, uuid

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "shortcuts")
OBJ = "￼"  # место подстановки переменной в тексте команды

def token(text, attachments):
    return {"Value": {"string": text, "attachmentsByRange": attachments}, "WFSerializationType": "WFTextTokenString"}

def ref(action_uuid, name):
    return {"OutputUUID": action_uuid, "Type": "ActionOutput", "OutputName": name}

def build(suffix, title):
    t_id, d_id, n_id = (str(uuid.uuid4()).upper() for _ in range(3))
    actions = [
        # 1. Личная ссылка (вставляется при добавлении команды)
        {"WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
         "WFWorkflowActionParameters": {"UUID": t_id, "WFTextActionText": ""}},
        # 2. Запрос к сайту: записать воду или узнать, сколько выпито
        {"WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl",
         "WFWorkflowActionParameters": {"UUID": d_id, "WFHTTPMethod": "GET", "ShowHeaders": False,
                                        "WFURL": token(OBJ + suffix, {"{0, 1}": ref(t_id, "Text")})}},
        # 3. Ответ сайта — уведомлением
        {"WFWorkflowActionIdentifier": "is.workflow.actions.notification",
         "WFWorkflowActionParameters": {"UUID": n_id, "WFNotificationActionTitle": title,
                                        "WFNotificationActionSound": False,
                                        "WFNotificationActionBody": token(OBJ, {"{0, 1}": ref(d_id, "Contents of URL")})}},
    ]
    return {
        "WFWorkflowClientVersion": "2302.0.4",
        "WFWorkflowMinimumClientVersion": 900,
        "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowIcon": {"WFWorkflowIconStartColor": 463140863, "WFWorkflowIconGlyphNumber": 59511},
        "WFWorkflowTypes": ["NCWidget", "WatchKit"],
        "WFWorkflowInputContentItemClasses": [],
        "WFWorkflowOutputContentItemClasses": [],
        "WFWorkflowHasOutputFallback": False,
        "WFWorkflowHasShortcutInputVariables": False,
        "WFQuickActionSurfaces": [],
        "WFWorkflowImportQuestions": [{
            "ActionIndex": 0, "Category": "Parameter", "ParameterKey": "WFTextActionText", "DefaultValue": "",
            "Text": "Вставьте личную ссылку с сайта Billionaires (раздел «Вода»). Сайт её уже скопировал: нажмите на поле и выберите «Вставить».",
        }],
        "WFWorkflowActions": actions,
    }

SHORTCUTS = [("Вода 250", "&ml=250", "Вода 💧"), ("Вода 500", "&ml=500", "Вода 💧"), ("Сколько воды", "&ml=0", "Вода сегодня")]

os.makedirs(OUT, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    for name, suffix, title in SHORTCUTS:
        raw = os.path.join(tmp, name + ".shortcut")
        with open(raw, "wb") as f:
            plistlib.dump(build(suffix, title), f, fmt=plistlib.FMT_BINARY)
        dst = os.path.join(OUT, name + ".shortcut")
        r = subprocess.run(["shortcuts", "sign", "--mode", "anyone", "--input", raw, "--output", dst], capture_output=True, text=True)
        if r.returncode != 0 or not os.path.exists(dst):
            sys.exit(f"Не удалось подписать «{name}»: {r.stderr.strip()}")
        print("готово:", dst, os.path.getsize(dst), "байт")
