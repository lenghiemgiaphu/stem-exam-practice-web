export class HttpError extends Error {
  status: number

  // Gán tường minh thay cho parameter property: Node chỉ còn hỗ trợ bỏ kiểu ("strip") khi chạy test trên bản mới.
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
