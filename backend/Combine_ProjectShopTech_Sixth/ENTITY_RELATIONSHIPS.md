# QUAN HỆ GIỮA CÁC ENTITY TRONG HỆ THỐNG GIỎ HÀNG

## 📊 Sơ Đồ Quan Hệ

```
User (1) ←→ (1) Cart (1) ←→ (N) CartItem (N) ←→ (1) Product
  ↓
Order (N) ←→ (N) OrderDetail (N) ←→ (1) Product
  ↓
Product (N) ←→ (1) Category
Product (1) ←→ (1) Discount
Product (1) ←→ (N) ProductReview
```

## 🔗 Chi Tiết Quan Hệ

### 1. User ↔ Cart (One-to-One)
- **User**: `@OneToOne(mappedBy = "user")` - Một user có một cart
- **Cart**: `@OneToOne @JoinColumn(name = "user_id", nullable = false, unique = true)` - Cart thuộc về một user
- **Cascade**: Không cascade (Cart được tạo riêng khi cần)
- **Fetch**: LAZY (tối ưu performance)

### 2. Cart ↔ CartItem (One-to-Many)
- **Cart**: `@OneToMany(mappedBy = "cart", cascade = CascadeType.ALL, fetch = FetchType.LAZY)` - Một cart có nhiều cart items
- **CartItem**: `@ManyToOne @JoinColumn(name = "cart_id", nullable = false)` - CartItem thuộc về một cart
- **Cascade**: ALL (khi xóa cart thì xóa tất cả cart items)
- **Fetch**: LAZY (tối ưu performance)

### 3. CartItem ↔ Product (Many-to-One)
- **CartItem**: `@ManyToOne @JoinColumn(name = "product_id", nullable = false)` - CartItem tham chiếu đến một product
- **Product**: `@OneToMany(mappedBy = "product", cascade = CascadeType.REMOVE, fetch = FetchType.LAZY)` - Một product có thể có nhiều cart items
- **Cascade**: REMOVE (khi xóa product thì xóa tất cả cart items chứa product đó)
- **Fetch**: LAZY (tối ưu performance)

## ✅ Các Cải Tiến Đã Thực Hiện

### 1. **Nullable Constraints**
- `user_id` trong Cart: `nullable = false, unique = true`
- `cart_id` trong CartItem: `nullable = false`
- `product_id` trong CartItem: `nullable = false`

### 2. **Fetch Strategy**
- Tất cả quan hệ đều sử dụng `FetchType.LAZY`
- Tránh N+1 query problem
- Tối ưu performance

### 3. **Cascade Strategy**
- **Cart → CartItem**: `CascadeType.ALL` (xóa cart thì xóa cart items)
- **Product → CartItem**: `CascadeType.REMOVE` (xóa product thì xóa cart items)
- **User → Cart**: Không cascade (Cart được quản lý riêng)

### 4. **Bidirectional Relationships**
- User ↔ Cart: Bidirectional
- Cart ↔ CartItem: Bidirectional  
- CartItem ↔ Product: Bidirectional

## 🎯 Lợi Ích Của Thiết Kế Này

### 1. **Data Integrity**
- Foreign key constraints đảm bảo tính toàn vẹn dữ liệu
- Không thể tạo CartItem mà không có Cart và Product

### 2. **Performance**
- Lazy loading tránh load dữ liệu không cần thiết
- Index trên foreign keys tăng tốc query

### 3. **Flexibility**
- Có thể query từ bất kỳ phía nào của quan hệ
- Dễ dàng thêm business logic

### 4. **Scalability**
- Thiết kế chuẩn cho ecommerce
- Dễ dàng mở rộng thêm tính năng

## 🔍 Query Examples

### Lấy giỏ hàng của user
```java
@Query("SELECT c FROM Cart c WHERE c.user.id = :userId")
Optional<Cart> findByUserId(@Param("userId") Long userId);
```

### Lấy cart items của cart
```java
@Query("SELECT ci FROM CartItem ci WHERE ci.cart.id = :cartId")
List<CartItem> findByCartId(@Param("cartId") Long cartId);
```

### Lấy cart items của product
```java
@Query("SELECT ci FROM CartItem ci WHERE ci.product.id = :productId")
List<CartItem> findByProductId(@Param("productId") Long productId);
```

### Tính tổng tiền cart
```java
@Query("SELECT COALESCE(SUM(ci.totalPrice), 0) FROM CartItem ci WHERE ci.cart.id = :cartId")
Double calculateTotalAmountByCartId(@Param("cartId") Long cartId);
```

## ⚠️ Lưu Ý Quan Trọng

### 1. **Transaction Management**
- Các thao tác với Cart và CartItem nên được wrap trong transaction
- Đảm bảo consistency khi cập nhật

### 2. **Concurrent Access**
- Cần xử lý concurrent access khi nhiều user cùng thao tác
- Sử dụng optimistic locking nếu cần

### 3. **Data Cleanup**
- Cần có job cleanup các Cart cũ không được sử dụng
- Xóa CartItem khi Product bị xóa

## 🚀 Kết Luận

Thiết kế quan hệ hiện tại đã được tối ưu và chuẩn hóa:
- ✅ Đúng chuẩn JPA/Hibernate
- ✅ Tối ưu performance
- ✅ Đảm bảo data integrity
- ✅ Dễ dàng maintain và extend
- ✅ Phù hợp với thiết kế ecommerce
