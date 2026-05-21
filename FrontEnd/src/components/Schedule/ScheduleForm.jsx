import { useState } from "react";
import axios from "axios";

const ScheduleForm = ({ onClose, defaultInfo }) => {
  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081/api";

  const [form, setForm] = useState({
    name: defaultInfo?.guestName || "",
    phone: defaultInfo?.guestPhone || "",
    email: "",
    note: "",
    appointmentAt: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setError("");

    // 🧠 Kiểm tra trường bắt buộc
    if (!form.name || !form.phone || !form.appointmentAt) {
      setError("Vui lòng nhập đầy đủ họ tên, SĐT và ngày giờ hẹn.");
      return;
    }

    try {
      setLoading(true);

      // ⚙️ Chuẩn bị payload theo BookingAppointmentDTO của backend
      const payload = {
        guestName: form.name,
        guestEmail: form.email,
        guestPhone: form.phone,
        notes: form.note,
        expectedArrival: new Date(form.appointmentAt).toISOString(), // ISO 8601
        isGuestBooking: true,
        userId: null,
      };

      console.log("📤 Gửi dữ liệu đặt lịch:", payload);

      const response = await axios.post(`${API_URL}/appointments`, payload, {
        headers: {
          "Content-Type": "application/json",
        },
      });

      console.log("✅ Phản hồi từ server:", response.data);
      alert("✅ Đặt lịch thành công!");
      onClose();
    } catch (err) {
      console.error("❌ Lỗi đặt lịch:", err);
      if (err.response) {
        alert(
          `❌ Lỗi ${err.response.status}: ${
            err.response.data.message || "Không thể đặt lịch."
          }`
        );
      } else {
        alert("❌ Không thể kết nối đến máy chủ. Kiểm tra lại API_URL.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/20 backdrop-blur-sm transition-all duration-300">
      <div className="bg-white rounded-lg w-full max-w-md shadow-lg p-6 animate-fadeIn">
        <h2 className="text-xl font-semibold mb-4 text-blue-600 text-center">
          📅 Đặt lịch cho khách hàng
        </h2>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Họ tên */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Họ và tên *
            </label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Nhập họ tên khách hàng"
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-400"
              required
            />
          </div>

          {/* Số điện thoại */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Số điện thoại *
            </label>
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="Nhập số điện thoại"
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-400"
              required
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              name="email"
              value={form.email}
              onChange={handleChange}
              type="email"
              placeholder="Nhập email (nếu có)"
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-400"
            />
          </div>

          {/* Ngày giờ dự kiến */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Ngày & Giờ dự kiến *
            </label>
            <input
              type="datetime-local"
              name="appointmentAt"
              value={form.appointmentAt}
              onChange={handleChange}
              min={new Date().toISOString().slice(0, 16)}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-400"
              required
            />
          </div>

          {/* Ghi chú */}
          <div>
            <label className="block text-sm font-medium mb-1">Ghi chú</label>
            <textarea
              name="note"
              value={form.note}
              onChange={handleChange}
              placeholder="Nhập ghi chú thêm..."
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-400"
            />
          </div>

          {/* Hiển thị lỗi nếu có */}
          {error && (
            <div className="text-red-500 text-sm text-center font-medium">
              {error}
            </div>
          )}

          {/* Nút hành động */}
          <div className="flex justify-end space-x-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-gray-300 hover:bg-gray-400 text-gray-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-green-500 hover:bg-green-600 text-white disabled:opacity-50"
            >
              {loading ? "⏳ Đang gửi..." : "Lưu lịch"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ScheduleForm;