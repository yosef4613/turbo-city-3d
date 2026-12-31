// שורה של נחשון, ברק או רב־החובל: הקול כשיש הקלטה (והממשק מציג איתו כתובית), ועד אז כתובית בלבד
export function speak(call, who, text, id) {
  if (!text) return; const lineId = 'sky.' + id;
  if (call('audio', 'recorded', lineId) && !call('audio', 'speaking')) { call('audio', 'say', who, text, { lineId }); return; }
  call('ui', 'subtitle', who, text, 1900 + text.length * 55);
}
