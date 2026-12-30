// מלון הים: אותו לובי של hotel.js, במראה של חוף — קירות תכלת־לבן, שטיח גלים, צדפים, ציור ים גדול ואקווריום במקום האח.
import hotel from './hotel.js';
export default { ...hotel, id: 'seahotel', floor: ['#d9dcd6', 9, 12], wall: '#d3e4e8', back: '#d3e4e8', wains: { h: 1.15, c: '#5d9db0', k: 2 }, ceil: '#eef1ec', trim: '#f1f3ef', frame: '#e4ebeb', build: (K, o) => hotel.build(K, { ...o, brand: 'seahotel' }) };
