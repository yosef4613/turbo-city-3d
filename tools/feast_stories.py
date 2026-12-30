#!/usr/bin/env python3
"""משימות החגים: כותב את data/story/side/feast_<חג>.json (המבנה: data/story/side/README.md).
הטקסטים והמקומות — כאן; אחרי שינוי מריצים שוב:  python3 tools/feast_stories.py"""
import json, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'story', 'side')
PI = 3.1416

def look(age, main, top='vest', shirt='#f4f2ea', beard='full', hat=False, hair=None, skin='#cc9a78', w=1.0, belly=0.2, glasses=None, trousers='#2a2d33'):
    kid = age < 14; hc = hair or ('#dcd9d3' if age > 65 else '#8b8680' if age > 52 else '#3a281a')
    return {'height': 1.3 if kid else 1.7 if age > 65 else 1.76, 'age': age, 'build': {'width': 0.86 if kid else w, 'belly': 0.0 if kid else belly, 'shoulders': 1.0}, 'skin': skin,
            'hair': {'style': 'short' if age < 65 else 'receding', 'color': hc}, 'brows': {'thick': 0.7, 'color': hc}, 'beard': {'style': 'none' if kid else beard, 'color': hc, 'length': 1.3 if age > 65 else 1.0},
            'glasses': {'style': glasses, 'color': '#3a3226'} if glasses else None, 'face': {'jaw': 1.0, 'nose': 'round', 'cheeks': 0.6, 'wrinkles': 0.0 if kid else min(0.95, max(0, (age - 30) / 55))},
            'outfit': {'top': top, 'shirt': shirt, 'main': main, 'trousers': trousers, 'trim': '#2a2b30', 'shoes': '#2a1e16', 'kippah': '#1f2a44' if kid else '#141414'},
            'accessories': (['hat', 'peyot'] if hat else ['kippah', 'peyot']) + ([] if kid else ['tzitzit']), 'anim': {'posture': 0.5 if age > 70 else 0.05, 'energy': 0.35 if age > 70 else 0.75, 'gesture': 'eager' if kid else 'lively'}}

def cast(name, role, color, voice, style, pitch, lk):
    return {'name': name, 'short': name, 'role': role, 'color': color, 'voice': voice, 'style': style, 'gameVoice': {'pitch': pitch, 'range': 7, 'rate': 5.0, 'wave': 'triangle', 'vibrato': 0.1, 'timbre': 'חם', 'pattern': 'plain'}, 'look': lk}

class Story:
    def __init__(self, feast, name, giver, summary, after=('m02',), money=300, when='', plant=False):
        self.id, self.n, self.feast = 'feast_' + feast, 0, feast
        self.d = {'id': self.id, 'name': name, 'giver': 'ss_feast_' + giver, 'summary': summary, 'cast': {}, 'start': {'feast': feast, 'after': list(after), 'if': ['@feast:' + feast + when, '!@shmita'] if plant else '@feast:' + feast + when}, 'steps': [], 'reward': {'money': money}, 'world': []}
        self.g = 'ss_feast_' + giver; self.extra = ['!@shmita'] if plant else [] # בשנת שמיטה לא נוטעים ולא זורעים
    def c(self, id, *a): self.d['cast']['ss_feast_' + id] = cast(*a)
    def L(self, *pairs):
        out = []
        for who, text in pairs:
            self.n += 1; out.append({'id': 'ss_%s.%02d' % (self.id, self.n), 'char': who if who in ('yosef', 'mordechai', 'rivi') else 'ss_feast_' + who, 'text': text})
        return out
    def start(self, x, z, h, shout, *intro):
        self.d['start'].update({'at': {'x': x, 'z': z, 'h': h}, 'clock': 0.4, 'hook': {'char': self.g, 'shout': self.L((self.g[9:], shout))[0]}}); self.d['intro'] = {'kind': 'scene', 'lines': self.L(*intro)}
    def step(self, type, hint, **k):
        s = {'id': 's%d' % (len(self.d['steps']) + 1), 'type': type, 'hint': hint, **k}; self.d['steps'].append(s); return s
    def flag(self, s, f): s['onDone'] = [{'do': 'set_flag', 'flag': '@g:' + f}]
    def after(self, id, x, z, h, *lines, **k): self.d['world'].append({'npc': 'ss_feast_' + id, 'at': {'x': x, 'z': z, 'h': h}, 'if': ['done', '@feast:' + self.feast] + self.extra + k.get('cond', []), 'say': self.L(*[(id, t) for t in lines])})
    def save(self):
        with open(os.path.join(OUT, self.id + '.json'), 'w', encoding='utf-8') as f: json.dump(self.d, f, ensure_ascii=False, indent=1); f.write('\n')

box = lambda label, **k: {'kind': 'parcel', 'shape': 'box', 'label': label, 'size': [0.5, 0.36, 0.42], **k}

# ---------- חנוכה: האור בכיכר ----------
s = Story('hanuka', 'האור בכיכר', 'mendel', 'חשמלאי העירייה תלה שלושים מטר של נורות בכיכר. אף אחת לא נדלקת.')
s.c('mendel', 'מנדל', 'חשמלאי העירייה', '#2f6fb4', 'Achird', 'a warm, frazzled city electrician in his forties, talks fast, laughs at himself', 135, look(44, '#2f5b8e', w=1.08, belly=0.5))
s.c('duvi', 'דובי', 'ילד שמחכה לאורות', '#e2a32b', 'Leda', 'an impatient, cheerful eight year old boy', 235, look(8, '#c8503a', top='sport_jacket'))
s.start(1949.5, 1706, 2.6, 'אתה עם הרכב? יש לי פה כיכר שלמה בחושך!',
        ('mendel', 'תליתי את כל השרשראות. חיברתי. לחצתי. ונדלקה רק נורה אחת, אצלי באוטו.'), ('yosef', 'אולי זה סימן.'), ('mendel', 'זה קצר. הנורות נשרפו. בשוק מחכים לי שני ארגזים חדשים, ואני לא זז מהסולם.'), ('duvi', 'גם אני לא זז. אמרו לי שיהיה פה אור!'))
s.step('deliver', 'הבא מהשוק שני ארגזי נורות לכיכר', pickup='old_town_market', dropoff={'x': 1952, 'z': 1704, 'label': 'כיכר העיר'}, cargo='ארגזי נורות', prop={'kind': 'bulbs', 'label': 'ארגז הנורות', 'count': 2, 'dropLabel': 'ליד הסולם', 'at': {'x': 1953.6, 'z': 1703.4, 'h': 2.8}}, help='הארגזים ליד דוכני השוק. העמס את שניהם, וחזור אל מנדל.')
s.step('cable', 'חבר את הכבל של הכיכר לארון החשמל', label='הכבל של הכיכר', where='ארון החשמל', a={'x': 1950.5, 'z': 1700.5, 'h': 2.8}, b={'x': 1956.2, 'z': 1709.6, 'h': 2.8}, seconds=1.8, color='#e2a32b', help='הקצה של הכבל מחכה ליד הבמה. F לקחת, ואז אל ארון החשמל.')
s.d['steps'].append({'id': 's3', 'type': 'choice', 'flag': 'light', 'q': 'יש שני צבעים בארגזים. איזה אור יהיה בכיכר?', 'objective': 'בחר את צבע האור', 'options': [
    {'id': 'gold', 'label': 'זהוב וחם', 'lines': s.L(('mendel', 'זהוב. כמו חלון של בית.'))}, {'id': 'white', 'label': 'לבן ובוהק', 'lines': s.L(('mendel', 'לבן! יראו אותנו עד האי.')), 'onDone': []}]})
s.flag(s.step('install', 'הרם את המתג הגדול', at={'x': 1956.2, 'z': 1709.6, 'h': 2.8}, curb=False, seconds=2.2, pose='pull', label='מרימים את המתג', where='ארון החשמל', done='האורות של הכיכר נדלקו', help='עמוד מול ארון החשמל והחזק F.'), 'hanuka_lit')
s.step('talk', 'דבר עם מנדל ועם דובי', lines=s.L(('duvi', 'וואו! מנדל, זה כולן! ספרתי!'), ('mendel', 'שלושים מטר, ואפילו לא קפיצה אחת בשעון. יוסף, אתה חייב לי לתת לך סופגנייה.'), ('duvi', 'שתיים. אחת בשביל מי שספר.')))
s.after('mendel', 1949.5, 1706, 2.8, 'רואה? עוד דולק. אני בא כל ערב לבדוק, ליתר ביטחון.', 'הדוכן שם נותן סופגנייה למי שמביא נורות. סיפרתי להם עליך.'); s.after('duvi', 1953, 1706.4, 0.2, 'מאתיים ושתים־עשרה נורות. ספרתי פעמיים.')
s.save()

# ---------- פורים: השרשרת ----------
s = Story('purim', 'משלוח שלא נגמר', 'ahrale', 'משלוח מנות אחד לתחנת הכיבוי. מה כבר יכול להסתבך.')
s.c('ahrale', 'אהרל׳ה', 'ילד בתחפושת כבאי', '#c8312b', 'Leda', 'a bold ten year old boy in a costume, speaks like a tiny commander', 225, look(10, '#c8312b', top='sport_jacket'))
s.c('tuvia', 'טוביה', 'כבאי בתורנות', '#b3261e', 'Orus', 'a hearty firefighter in his thirties, booming and delighted', 120, look(36, '#a3261d', top='sport_jacket', w=1.12))
s.c('zelig', 'זליג', 'השומר של תחנת הרדיו', '#6a55a8', 'Algieba', 'a dry, sleepy night watchman around sixty with a hidden sweet tooth', 112, look(61, '#3a3f58', glasses='round', belly=0.4))
s.start(1345, 1829, 0.2, 'כבאי מחפש כבאים! יש לך רכב?', ('ahrale', 'יש לי משלוח לתחנת הכיבוי. אני כבאי, הם כבאים. זה הגיוני.'), ('yosef', 'והכבאית שלך?'), ('ahrale', 'שלושה גלגלים, ואחד מהם שבור. קח אתה. אבל בלי לאכול בדרך!'))
bas = lambda c, **k: {'kind': 'mishloach', 'label': 'משלוח המנות', 'color': c, **k}
s.step('deliver', 'קח את משלוח המנות לתחנת הכיבוי', pickup={'x': 1347.4, 'z': 1829, 'h': 0.2, 'label': 'הדוכן בשוק'}, dropoff='fire_station', cargo='משלוח מנות', prop=bas('#D8342C', handTo='ss_feast_tuvia', dropLabel='תחנת הכיבוי'), help='הסלסלה על הרצפה ליד הדוכן. העמס אותה וסע לכבאים.')
s.step('talk', 'דבר עם טוביה', npc='ss_feast_tuvia', at='fire_station', lines=s.L(('tuvia', 'מהקטן עם הקסדה? הוא מסדר אותנו כל שנה! רגע, יש לנו משהו לזליג, השומר ברדיו.'), ('yosef', 'משלוח תמורת משלוח.'), ('tuvia', 'ככה זה בפורים. אתה נכנס עם אחד ויוצא עם אחד.')))
s.step('deliver', 'קח את המשלוח של הכבאים לתחנת הרדיו', pickup='fire_station', dropoff='radio_station', cargo='משלוח מנות', prop=bas('#2F8FD6', handTo='ss_feast_zelig', dropLabel='הכניסה לרדיו'), help='טוביה הניח סלסלה עם סרט כחול. העמס אותה.')
s.step('talk', 'דבר עם זליג', npc='ss_feast_zelig', at='radio_station', lines=s.L(('zelig', 'לי? עשרים שנה אני יושב פה. חשבתי שאף אחד לא יודע שיש שומר.'), ('zelig', 'יש לי שקית אגוזים וסלסלה יפה. מי הקטן שהתחיל את זה?')))
s.d['steps'].append({'id': 's5', 'type': 'choice', 'flag': 'who', 'q': 'למי הולך המשלוח של זליג?', 'objective': 'החלט למי לתת', 'options': [
    {'id': 'boy', 'label': 'לאהרל׳ה, שהתחיל', 'lines': s.L(('zelig', 'סגור את המעגל. ותגיד לו: מכבאי לשומר, כל הכבוד.'))}, {'id': 'all', 'label': 'לכל הילדים בכיכר', 'lines': s.L(('zelig', 'לכולם? אז רגע, אני מוסיף סוכריות. ועוד קצת. ועוד קצת.'))}]})
s.step('deliver', 'קח את המשלוח בחזרה לשוק, לאהרל׳ה', **{'if': 'who=boy'}, pickup='radio_station', dropoff={'x': 1345, 'z': 1829, 'label': 'השוק'}, cargo='משלוח מנות', prop=bas('#5FA84B', handTo='ss_feast_ahrale', dropLabel='ליד הדוכן'))
s.step('deliver', 'קח את המשלוח לילדים בכיכר העיר', **{'if': 'who=all'}, pickup='radio_station', dropoff={'x': 1957, 'z': 1706, 'label': 'כיכר העיר'}, cargo='משלוח מנות', prop=bas('#F2C14E', dropLabel='ליד הבמה', at={'x': 1957, 'z': 1705, 'h': 2.8}))
s.step('talk', 'ספר מה קרה עם המשלוח', **{'if': 'who=boy'}, npc='ss_feast_ahrale', at={'x': 1345, 'z': 1829, 'h': 0.2}, lines=s.L(('ahrale', 'שלחתי אחד וקיבלתי אחד? והכבאים?'), ('yosef', 'גם הם. וגם השומר.'), ('ahrale', 'אז בסוף לכולם יש. הסתדר לי מצוין.')))
s.after('ahrale', 1345, 1829, 0.2, 'יש לי עכשיו רשימה. שבעה־עשר איש. יש לך רכב גדול יותר?', cond=['who=boy']); s.after('ahrale', 1957.5, 1707.5, 0.2, 'זליג שלח לכולם סוכריות! אני אפילו לא מכיר אותו!', cond=['who=all'])
s.save()

# ---------- פסח: שליחות שקטה ----------
s = Story('pesach', 'שליחות שקטה', 'hillel', 'שלושה ארגזים לבית אחד, ואף אחד לא צריך לדעת מי הביא.')
s.c('hillel', 'הלל', 'מנהל חלוקת קמחא דפסחא', '#3e8e6a', 'Achird', 'a kind, efficient organizer in his fifties, speaks softly about delicate things', 128, look(53, '#2f6e55', glasses='round'))
s.c('sandler', 'ר׳ זושא', 'סנדלר ותיק', '#7a5a3a', 'Algieba', 'an elderly cobbler, proud, gentle and easily moved', 108, look(74, '#3b332c', hat=True, top='suit'))
s.start(1957.5, 1709.5, 2.9, 'אפשר לבקש ממך דבר קטן? בשקט.', ('hillel', 'יש סנדלר ברחוב הצר, ר׳ זושא. כל השנה הוא מתקן נעליים לילדים ואומר שישלמו אחר כך.'), ('yosef', 'ולא משלמים.'), ('hillel', 'והוא לא מזכיר. הארגזים האלה בשבילו. אבל אם ידע ממי, הוא יחזיר אותם.'))
s.step('deliver', 'העמס שלושה ארגזים וקח אותם לר׳ זושא', pickup={'x': 1953, 'z': 1707, 'h': 2.9, 'label': 'האוהל בכיכר'}, dropoff={'x': 1631, 'z': 1829, 'label': 'הבית של ר׳ זושא'}, cargo='ארגזי מצות ומצרכים', prop=box('הארגז', count=3, dropLabel='ליד הדלת', at={'x': 1627.6, 'z': 1829.4, 'h': 1.51}), help='הארגזים ליד האוהל בכיכר. שלושה, אחד אחרי השני.')
s.d['steps'].append({'id': 's2', 'type': 'choice', 'flag': 'note', 'q': 'לשים פתק על הארגזים?', 'objective': 'החלט אם להשאיר פתק', 'options': [
    {'id': 'shoes', 'label': '״בעד התיקונים״', 'lines': s.L(('yosef', 'בעד התיקונים. זה גם נכון.'))}, {'id': 'none', 'label': 'בלי פתק', 'lines': s.L(('yosef', 'בלי פתק. שיהיה פשוט שלו.'))}]})
s.step('hide', 'התרחק מהדלת והסתתר מאחורי הארגזים', at={'x': 1629.5, 'z': 1840.5, 'h': 0.0}, r=2.2, seconds=6, **{'from': 'ss_feast_sandler'}, lines=s.L(('sandler', 'מי שם? ...ארגזים? שלושה?'), ('sandler', 'מצות. ותפוחי אדמה. ומיץ ענבים לילדים. מי יודע שהנכדים באים אליי?'), ('sandler', 'שיהיה לו כל טוב, מי שזה לא היה.')))
s.step('drive_to', 'חזור אל הלל בכיכר', at={'x': 1957, 'z': 1712}, radius=14)
s.step('talk', 'ספר להלל', lines=s.L(('hillel', 'נו? הוא ראה אותך?'), ('yosef', 'הוא ראה ארגזים.'), ('hillel', 'מצוין. אני כאן שלושים שנה, ועוד לא ראיתי אף אחד.')))
s.after('sandler', 1627.8, 1826.5, 1.51, 'הנכדים כאן! אתה לא יודע במקרה מי שם פה ארגזים? לא? חבל.', 'תביא לי את הנעליים שלך. נראה שהלכת הרבה.')
s.save()

# ---------- ל"ג בעומר: מאה קרשים ----------
s = Story('omer', 'מאה קרשים', 'itzik', 'חבורת ילדים אספה קרשים חודש שלם. העגלה שלהם נשברה באמצע הדרך.')
s.c('itzik', 'איציק', 'ראש חבורת הקרשים', '#e07b2a', 'Leda', 'an eleven year old boy, hoarse from shouting orders, very serious about wood', 215, look(11, '#d8622a', top='sport_jacket'))
s.c('nahum', 'שמעון', 'השומר של הטיילת', '#2f8fd6', 'Orus', 'a calm promenade watchman in his forties, slow and reliable', 118, look(45, '#2f6fb5', top='sport_jacket'))
s.start(889.5, 1590, 1.2, 'סליחה! יש לך מקום לקרשים?', ('itzik', 'אספנו מאה קרשים. מאה! ואז העגלה נשברה, והכול נשאר בשני מקומות.'), ('yosef', 'וזה מה שיש כאן?'), ('itzik', 'שבעה. עם שבעה עושים מדורה לנמלים.'))
pl = lambda n, x: {'kind': 'planks', 'label': 'צרור הקרשים', 'heavy': True, 'count': n, 'dropLabel': 'ליד המדורה', 'at': {'x': x, 'z': 1600.5, 'h': 1.4}}
s.step('deliver', 'הבא שני צרורות קרשים מהמרינה למדורה', pickup='marina', dropoff={'x': 903, 'z': 1597, 'label': 'המדורה מול הטיילת'}, cargo='צרורות קרשים', prop=pl(2, 889.5), help='הקרשים בכניסה למרינה. הרם כל צרור והעמס לרכב.')
s.step('deliver', 'הבא את הצרור האחרון מתחנת הדלק', pickup='gas_station_1', dropoff={'x': 903, 'z': 1597, 'label': 'המדורה מול הטיילת'}, cargo='צרור קרשים', prop=pl(1, 892), say={'kind': 'scene', 'lines': s.L(('itzik', 'שבעים ושבעה! עוד צרור אחד, בתחנת הדלק. השארתי שם את יענקי לשמור עליו.'))}, help='הצרור האחרון ליד תחנת הדלק, צפונית לטיילת.')
s.d['steps'].append({'id': 's3', 'type': 'choice', 'flag': 'shape', 'q': 'איך בונים את המדורה?', 'objective': 'החלט איך בונים', 'options': [
    {'id': 'tall', 'label': 'גבוהה, כמו מגדל', 'lines': s.L(('itzik', 'גבוהה! שיראו אותה מהאי!'))}, {'id': 'wide', 'label': 'רחבה, עם מקום לכולם', 'lines': s.L(('itzik', 'רחבה. גם הקטנים צריכים לשבת קרוב. לא קרוב מדי.'))}]})
s.flag(s.step('install', 'סדר את הקרשים למדורה', at={'x': 886.4, 'z': 1596, 'h': 1.5}, curb=False, prop={'kind': 'planks', 'label': 'הקרשים'}, camDist=6, seconds=4, pose='work', label='מסדרים את הקרשים', where='המדורה', consume='placed', done='המדורה מוכנה', help='לך אל ערמת הקרשים הגדולה והחזק F.'), 'omer_wood')
s.step('talk', 'דבר עם איציק ועם שמעון', lines=s.L(('nahum', 'יפה. יש לי פה שני דליי מים וחול. אני נשאר עד שהגחלת האחרונה כבה.'), ('itzik', 'ויש תפוחי אדמה! ארבעים! חלק אפילו עטופים.'), ('yosef', 'ומי ידליק?'), ('itzik', 'המבוגרים. אנחנו מנהלים.')))
s.after('itzik', 890, 1591, 1.2, 'ספרתי שוב. מאה ושלושה קרשים. מאיפה באו השלושה?', 'שמרתי לך תפוח אדמה. הוא קצת שחור, אבל רק מבחוץ. וקצת מבפנים.')
s.save()

# ---------- שבועות: פרחים לרחבה ----------
FL = {'kind': 'parcel', 'shape': 'flowers', 'label': 'הפרחים', 'size': [0.44, 0.5, 0.44]}
s = Story('shavuot', 'הרחבה הירוקה', 'gavriel', 'הגבאי רוצה לקשט את רחבת בית הכנסת. הפרחים מחכים בשוק, והגב שלו לא.', plant=True)
s.c('gavriel', 'גבריאל', 'גבאי בית הכנסת הגדול', '#5fa84b', 'Achird', 'a cheerful synagogue caretaker in his sixties, precise about flowers', 122, look(63, '#2b3140', top='suit', glasses='round', hat=True))
s.start(1782, 1140, 3.1, 'בחור! כמה עציצים נכנסים לך ברכב?', ('gavriel', 'הזמנתי שלושה סידורים גדולים. המוכר שאל אם יש לי משאית. אמרתי לו: יש לי אמון.'), ('yosef', 'ואיך זה הסתדר?'), ('gavriel', 'עכשיו באת אתה. רואה? הסתדר.'))
s.step('deliver', 'הבא שלושה סידורי פרחים מהשוק לבית הכנסת', pickup='old_town_market', dropoff={'x': 1785, 'z': 1152, 'label': 'בית הכנסת הגדול'}, cargo='סידורי פרחים', fragile=True, prop={'kind': 'parcel', 'shape': 'flowers', 'label': 'סידור הפרחים', 'size': [0.44, 0.5, 0.44], 'count': 3, 'fragile': 0.5, 'dropLabel': 'ליד השדרה', 'at': {'x': 1784, 'z': 1143, 'h': 3.1}}, help='הפרחים ליד הדוכנים בשוק. סע בעדינות.')
s.flag(s.step('install', 'סדר את הערוגה שמימין', at={'x': 1793, 'z': 1121.8, 'h': 3.1}, curb=False, prop=FL, camDist=4, seconds=2.6, pose='work', label='שותלים', where='הערוגה', help='לך אל המקום המסומן והחזק F.'), 'shavuot_2')
s.flag(s.step('install', 'סדר את הערוגה שמשמאל', at={'x': 1773, 'z': 1123, 'h': 3.1}, curb=False, prop=FL, camDist=4, seconds=2.6, pose='work', label='שותלים', where='הערוגה'), 'shavuot_1')
s.d['steps'].append({'id': 's4', 'type': 'choice', 'flag': 'arch', 'q': 'נשאר סידור אחד. מה עושים איתו?', 'objective': 'החלט מה עושים עם הפרחים', 'options': [
    {'id': 'arch', 'label': 'שער פרחים בכניסה לרחבה', 'lines': s.L(('gavriel', 'שער! ארבעים שנה אני חולם על שער, ותמיד נגמר לי החוט.'))}, {'id': 'kids', 'label': 'שער, עם פרח לכל ילד', 'lines': s.L(('gavriel', 'ופרח לכל ילד שעובר. אז השער יהיה קצת דליל. הילדים לא.'))}]})
s.flag(s.step('install', 'בנה את שער הפרחים', at={'x': 1784.4, 'z': 1145.3, 'h': 3.1}, curb=False, prop=FL, camDist=7, seconds=3.4, pose='work', label='בונים את השער', where='הכניסה לרחבה', consume='placed', done='השער עומד'), 'shavuot_3')
s.step('talk', 'דבר עם גבריאל', lines=s.L(('gavriel', 'תראה אותו. ירוק מלמטה, ורוד מלמעלה, וישר. ישר זה הכי קשה.'), ('yosef', 'הוא נוטה קצת שמאלה.'), ('gavriel', 'זה הוא מקבל את פני הבאים.')))
s.after('gavriel', 1786.4, 1143, 3.1, 'שלוש פעמים היום שאלו אותי מי הגנן. אמרתי: נהג.', 'השקיתי. פעמיים. אולי שלוש.')
s.save()

# ---------- סוכות: סוכה לשכן ----------
s = Story('sukkot', 'סוכה לשכן', 'moshe', 'ר׳ משה בונה את הסוכה שלו לבד כבר חמישים שנה. השנה הסולם גבוה מדי.')
s.c('moshe', 'ר׳ משה', 'שכן מבוגר מהפרברים', '#5b7fa6', 'Algieba', 'a dignified man in his late seventies, stubborn, funny, moved but hides it', 106, look(78, '#24262c', top='suit', hat=True))
s.c('nati', 'נתי', 'הבן של השכנים', '#3f8fd0', 'Leda', 'a helpful, talkative nine year old boy', 230, look(9, '#3f8fd0', top='sport_jacket'))
s.start(2589.5, 2447, 2.9, 'אני לא צריך עזרה! ...מה הגובה שלך?', ('moshe', 'חמישים שנה אני בונה לבד. השנה הסולם התארך. לא יודע מה עשו לו.'), ('nati', 'הוא אותו סולם, ר׳ משה.'), ('moshe', 'נתי, תן לאיש להציע.'), ('yosef', 'אני מציע.'), ('moshe', 'אם אתה מתעקש. הסכך והקרשים בכיכר העיר, שמורים על שמי.'))
s.step('deliver', 'הבא את הסכך והקרשים מכיכר העיר לר׳ משה', pickup={'x': 1981, 'z': 1713, 'h': 4.7, 'label': 'ערמת הסכך בכיכר'}, dropoff={'x': 2592, 'z': 2453, 'label': 'החצר של ר׳ משה'}, cargo='סכך וקרשים', prop={'kind': 'schach', 'label': 'הסכך', 'heavy': True, 'items': [{'kind': 'schach', 'label': 'הסכך'}, {'kind': 'planks', 'label': 'הקרשים'}], 'count': 2, 'dropLabel': 'בחצר', 'at': {'x': 2589.6, 'z': 2443.6, 'h': 3.1}}, help='הערמה מחכה בצד המזרחי של הכיכר. העמס את הסכך ואת הקרשים.')
b = dict(at={'x': 2594, 'z': 2445.4, 'h': 3.14}, curb=False, pose='work', where='הסוכה', camDist=6.5, prop={'kind': 'planks', 'label': 'הקרשים', 'n': 3})
s.flag(s.step('install', 'העמד את המסגרת', seconds=3, label='מעמידים עמודים', done='המסגרת עומדת', help='עמוד במקום המסומן בחצר והחזק F.', **b), 'sukkot_1')
s.flag(s.step('install', 'קשור את הדפנות', seconds=2.6, label='קושרים את הבד', **b), 'sukkot_2')
s.flag(s.step('install', 'הנח את הסכך', seconds=3, label='מניחים סכך', consume='placed', done='יש סכך', **b), 'sukkot_3')
s.d['steps'].append({'id': 's5', 'type': 'choice', 'flag': 'deco', 'q': 'נתי הביא קישוטים. מי תולה?', 'objective': 'החלט מי תולה את הקישוטים', 'options': [
    {'id': 'nati', 'label': 'נתי, על הכתפיים שלך', 'lines': s.L(('nati', 'גבוה! עוד! הרימון נגע לי באף!'))}, {'id': 'moshe', 'label': 'ר׳ משה, כמו כל שנה', 'lines': s.L(('moshe', 'את השרשרת הזאת תלתה הבת שלי כשהייתה בגובה השולחן. תחזיק לי את הסולם.'))}]})
s.flag(s.step('install', 'תלה את הקישוטים', seconds=2.4, label='תולים קישוטים', done='הסוכה מוכנה', **b), 'sukkot_4')
s.step('talk', 'דבר עם ר׳ משה', lines=s.L(('moshe', 'ישרה. חזקה. אפילו לא זזה ברוח.'), ('nati', 'ר׳ משה, אתה בוכה?'), ('moshe', 'זה הסכך. הוא נשפך. יוסף, יש פה מקום לעוד כיסא. לא שאלה, הודעה.')))
s.after('moshe', 2589.5, 2447, 2.9, 'חמישים ואחת סוכות. זאת הכי ישרה. אל תספר לאחרות.', 'הסולם חזר לגובה הרגיל. מוזר.')
s.save()

# ---------- ט"ו בשבט: שלושה בורות ----------
s = Story('shvat', 'שלושה בורות', 'avner', 'הגנן של פארק העיר חפר חמישה־עשר בורות והזמין שנים־עשר שתילים.', plant=True)
s.c('avner', 'אבנר', 'הגנן של פארק העיר', '#4e8b3a', 'Orus', 'an earthy gardener in his fifties, slow, wry, speaks to plants', 116, look(56, '#3e6a34', w=1.06, belly=0.4))
s.c('yudi', 'יודי', 'ילד עם משפך', '#e2504a', 'Leda', 'a curious seven year old boy who asks endless questions', 240, look(7, '#e2504a', top='sport_jacket'))
s.start(2743, 1675, 2.9, 'אתה טוב בחשבון? אני, מסתבר, פחות.', ('avner', 'חפרתי חמישה־עשר בורות. הגיעו שנים־עשר שתילים. נשארו לי שלושה בורות מאוכזבים.'), ('yudi', 'אפשר למלא אותם במים?'), ('avner', 'יודי, זה נקרא שלולית. יוסף, בשוק שמרו לי שלושה.'))
s.step('deliver', 'הבא שלושה שתילים מהשוק לפארק העיר', pickup='old_town_market', dropoff={'x': 2745, 'z': 1678, 'label': 'פארק העיר'}, cargo='שתילים', fragile=True, prop={'kind': 'sapling', 'label': 'השתיל', 'count': 3, 'dropLabel': 'ליד הבורות', 'at': {'x': 2747, 'z': 1674.6, 'h': 3.1}}, help='השתילים ליד הדוכנים בשוק. העמס את שלושתם, וסע בעדינות.')
for i, (x, c) in enumerate([(2744, 'הראשון'), (2748, 'השני'), (2752, 'השלישי')]):
    s.flag(s.step('install', 'נטע את השתיל ' + c, at={'x': x, 'z': 1670.8, 'h': 3.14}, curb=False, prop={'kind': 'sapling', 'label': 'השתיל'}, camDist=3, seconds=2.8, pose='work', label='נוטעים', where='הבור', done='השתיל ' + c + ' נטוע', **({'consume': 'placed'} if i == 2 else {}), help='לך אל הבור המסומן והחזק F.'), 'shvat_%d' % (i + 1))
s.d['steps'].append({'id': 's5', 'type': 'choice', 'flag': 'name', 'q': 'יודי שואל איך קוראים לעץ השלישי.', 'objective': 'תן שם לעץ', 'options': [
    {'id': 'yudi', 'label': '״יודי״', 'lines': s.L(('yudi', 'על שמי? אז אני צריך לבוא כל יום לראות מי יותר גבוה!'))}, {'id': 'turbo', 'label': '״טורבו״', 'lines': s.L(('avner', 'טורבו. נו, נראה. עצים לא ממהרים, אבל אולי זה יעודד אותו.'))}]})
s.step('talk', 'דבר עם אבנר', lines=s.L(('avner', 'בעוד עשר שנים יהיה פה צל. בעוד עשרים, מישהו יתלונן על העלים.'), ('yudi', 'ובעוד מאה?'), ('avner', 'בעוד מאה ישאלו מי נטע. ולא יהיה להם מושג שזה היה נהג.')))
s.after('avner', 2743, 1675, 2.9, 'שלושתם נקלטו. דיברתי איתם. הם לא מדברים הרבה.'); s.after('yudi', 2752.6, 1674, 0.1, 'מדדתי. היום אני יותר גבוה. בינתיים.')
s.save()

# ---------- ראש השנה: השופר של ר' ברוך ----------
s = Story('rosh', 'השופר מהשוק', 'boaz', 'השופר של בית הכנסת חזר מהתיקון. עכשיו צריך להביא אותו לצד השני של העיר, בשלום.', when=':before')
s.c('boaz', 'בועז', 'בעל מלאכה בשוק', '#b98a52', 'Orus', 'a proud craftsman in his fifties, gravelly and exact', 114, look(55, '#6b4b2a', w=1.05, belly=0.35))
s.c('elimelech', 'ר׳ אלימלך', 'בעל תוקע', '#e2a32b', 'Algieba', 'a serene old man with a surprisingly strong voice', 104, look(72, '#1f2229', top='suit', hat=True))
s.start(1345, 1829, 0.2, 'יוסף! יש לך ידיים יציבות?', ('boaz', 'השופר של בית הכנסת הגדול. חודש ישב אצלי. היה בו סדק דק כמו שערה.'), ('yosef', 'ועכשיו?'), ('boaz', 'עכשיו הוא שר. אבל אם תיכנס איתו לבור בכביש, נתחיל מהתחלה. ויש גם ארגז דבש לקידוש.'))
s.step('deliver', 'קח את השופר והדבש לבית הכנסת, בעדינות', pickup={'x': 1347.4, 'z': 1829, 'h': 0.2, 'label': 'הדוכן של בועז'}, dropoff={'x': 1785, 'z': 1152, 'label': 'בית הכנסת הגדול'}, cargo='השופר והדבש', fragile=True, maxDamage=60, prop={'kind': 'shofar', 'label': 'השופר', 'fragile': 1, 'items': [{'kind': 'shofar', 'label': 'השופר'}, {'kind': 'honey', 'label': 'הדבש'}], 'count': 2, 'dropLabel': 'ליד הכניסה לרחבה', 'at': {'x': 1784, 'z': 1144, 'h': 3.1}}, help='השופר והדבש ליד הדוכן. העמס את שניהם וסע חלק.')
s.step('talk', 'דבר עם ר׳ אלימלך', npc='ss_feast_elimelech', at={'x': 1782.6, 'z': 1141, 'h': 3.1}, lines=s.L(('elimelech', 'הגיע! חודש לא ישנתי. ניסיתי להתאמן על צינור של גינה.'), ('yosef', 'ואיך היה?'), ('elimelech', 'רטוב.')))
s.d['steps'].append({'id': 's3', 'type': 'choice', 'flag': 'honey', 'q': 'למי ארגז הדבש?', 'objective': 'החלט למי הדבש', 'options': [
    {'id': 'kiddush', 'label': 'לשולחן של כולם', 'lines': s.L(('elimelech', 'לכולם. שישה צנצנות, ומאתיים איש. נמרח דק.'))}, {'id': 'boaz', 'label': 'צנצנת אחת חזרה לבועז', 'lines': s.L(('elimelech', 'נכון! הוא תיקן, ולא ביקש כלום. אני אביא לו בעצמי.'))}]})
s.step('talk', 'שמע את השופר', npc='ss_feast_elimelech', at={'x': 1782.6, 'z': 1141, 'h': 3.1}, lines=s.L(('elimelech', 'רגע. רק לבדוק שהוא מכיר אותי.'), ('elimelech', '...שומע? לא סדק ולא שריטה. תגיד לבועז שהוא שר יותר טוב ממני.')))
s.after('elimelech', 1786.2, 1141.6, 3.1, 'שנה טובה, יוסף! נשמע אותי עד השוק?', 'הדבש כבר על השולחן. חצי ממנו כבר על הילדים.')
s.save()
print('נכתבו 8 משימות')
