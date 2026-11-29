// Số liệu hiển thị trên landing page.
// TODO: nối dữ liệu thật — hiện đặt tay theo public/data*.js (433 câu hỏi, 50 chuyên đề, 8 đề thi).
//       Khi thêm câu hỏi/đề mới, cập nhật ở đây (hoặc sinh tự động từ một script build).
export const LANDING_STATS = {
  questions: 433,
  topics: 50,
  exams: 8,
} as const

// Ngày thi (định dạng ISO "YYYY-MM-DD"). Để chuỗi rỗng thì ẩn dòng đếm ngược ở cuối trang.
// Chưa đặt: hãy điền ngày thi chính thức khi đã có thông báo từ Bộ GD&ĐT.
export const EXAM_DATE: string = ''
