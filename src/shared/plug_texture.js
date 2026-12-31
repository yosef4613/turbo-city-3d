// טקסטורה של מקום אחד בתוך חומר שמשותף לכמה מקומות (r8-smooth). כשהמקום משתחרר הטקסטורה שלו יוצאת גם מהחומר.
// בלי זה החומר המשיך להצביע עליה, והציור הבא שלו (החימום של המקום הבא) העלה אותה שוב לכרטיס, ואז כבר לא היה מי שישחרר אותה:
// שלטי הקניון, 2048×3840, נשארו בכרטיס פעם אחת לכל בנייה מחדש.
// un — ‎{ value }‎ של החומר; blank — מה שם במקומה
export function plugTexture(un, tex, blank = null) {
  un.value = tex;
  if (!tex) return;
  const on = tex.userData.tcPlugs || (tex.userData.tcPlugs = new Set());
  if (on.has(un)) return;
  on.add(un);
  tex.addEventListener('dispose', () => { if (un.value === tex) un.value = blank; });
}
