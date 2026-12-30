// המתנ״ס — בניין 636, שדרות הנהר, בין המוסך לנהר. הלוגו מהמשחק הקודם (quarry/brands · community). הפנים: community.js
import { front } from './entrance_make.js';
export default (h) => front(h, {
  bid: 636, i: 2, logo: 'community', sign: { text: 'המתנ״ס', sub: 'אובניים · רכבות · שחמט · חוגים לבנים', bg: '#5d0c14', fg: '#fadcb1', fg2: '#ffb27a', ac: '#e66529', w: 7, h: 1.45 },
  id: 'community', name: 'המתנ״ס השכונתי', row: ['חימר', 'רכבת', 'מט!', 'חוגים'], icon: '🏺', bg: 'radial-gradient(ellipse at 50% 40%,#e66529 0%,#8a1f22 50%,#2a0609 100%)',
  hello: 'המתנ״ס. האובניים משמאל, רכבת הדגמים מימין, ובאמצע תמיד מישהו מפסיד בשחמט.', door: { w: 3.8, view: 'club', color: '#5d0c14', accent: '#ffb27a' },
});
