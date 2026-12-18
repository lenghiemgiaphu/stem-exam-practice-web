import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getAnalytics, isSupported } from "firebase/analytics";

// Đổi tên biến thành firebaseConfig để đồng bộ với hàm khởi tạo phía dưới
export const firebaseConfig = {
  apiKey: "AIzaSyANASc_31f6VwOBvTK9cnW6SU0acJEKDcE",
  authDomain: "labluyen.firebaseapp.com",
  projectId: "labluyen",
  storageBucket: "labluyen.firebasestorage.app",
  messagingSenderId: "835418152384",
  appId: "1:835418152384:web:f3cd668c78710a25f47c25",
  measurementId: "G-BDBTHLB31W"
};

// Khởi tạo Firebase
export const app = initializeApp(firebaseConfig);

// Khởi tạo dịch vụ Đăng nhập (Authentication)
export const auth = getAuth(app);

// Khởi tạo Analytics an toàn (tránh lỗi trên môi trường server/trình duyệt chặn)
export let analytics = null;
if (typeof window !== "undefined") {
  isSupported().then((yes) => {
    if (yes) analytics = getAnalytics(app);
  });
}
