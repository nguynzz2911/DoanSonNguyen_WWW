# Giải Pháp Đồng Bộ Hóa Kho Hàng (Inventory Synchronization)

## Vấn Đề Cần Giải Quyết

### Vấn đề 1: Đặt hàng vượt quá số lượng tồn kho
- **Ví dụ**: Kho còn 20 cái màn hình, khách order 21 cái
- **Yêu cầu**: Hệ thống phải báo lỗi, không cho phép stock âm

### Vấn đề 2: Race Condition - Nhiều khách cùng đặt sản phẩm cuối cùng
- **Ví dụ**: Kho còn đúng 1 cái, có 2 khách cùng đặt
- **Yêu cầu**: Người nhấn trước thành công, người đến sau báo lỗi

## Giải Pháp: Conditional UPDATE (Cách 1 - Tối Ưu Nhất)

### Cơ Chế Hoạt Động

#### 1. SQL Query với Điều Kiện
```sql
UPDATE Product p 
SET p.quantity = p.quantity - :quantity 
WHERE p.id = :productId 
AND p.quantity >= :quantity
```

**Điểm quan trọng**: 
- UPDATE chỉ thực thi khi `quantity >= requestedQuantity`
- Nếu điều kiện không thỏa, UPDATE không chạy → `rowsAffected = 0`

#### 2. Xử Lý Trong Code
```java
int rowsAffected = productRepository.decreaseProductQuantity(productId, requestedQuantity);

if (rowsAffected == 0) {
    // Không đủ hàng → throw exception → rollback transaction
    throw new AppException(ErrorCode.INSUFFICIENT_STOCK);
}
```

### Giải Quyết Vấn Đề 1: Đặt hàng vượt quá tồn kho

**Kịch bản**: Kho còn 20, khách order 21

1. **Khách đặt hàng**: Gọi API với `quantity = 21`
2. **Backend kiểm tra**: 
   - SQL: `UPDATE Product SET quantity = quantity - 21 WHERE id = ? AND quantity >= 21`
   - Điều kiện: `20 >= 21` → **FALSE**
   - Kết quả: UPDATE không thực thi → `rowsAffected = 0`
3. **Backend xử lý**: 
   - `rowsAffected == 0` → throw `INSUFFICIENT_STOCK` exception
   - Transaction rollback → không tạo OrderDetail
4. **Khách nhận**: Lỗi "Insufficient stock" → **KHÔNG THỂ ĐẶT HÀNG**

**Kết quả**: ✅ Stock không bao giờ âm

### Giải Quyết Vấn Đề 2: Race Condition - 2 khách cùng đặt sản phẩm cuối

**Kịch bản**: Kho còn 1, Khách A và Khách B cùng đặt (gần như đồng thời)

#### Timeline:

**Thời điểm T1**: Cả 2 khách cùng gửi request
- Stock hiện tại: 1

**Thời điểm T2**: Database xử lý (tuần tự hóa bởi database lock)

**Khách A (được xử lý trước)**:
1. SQL: `UPDATE Product SET quantity = quantity - 1 WHERE id = ? AND quantity >= 1`
2. Điều kiện: `1 >= 1` → **TRUE** ✅
3. UPDATE thực thi: `quantity = 1 - 1 = 0`
4. `rowsAffected = 1` → **THÀNH CÔNG**
5. Tạo OrderDetail → Commit transaction

**Khách B (được xử lý sau)**:
1. SQL: `UPDATE Product SET quantity = quantity - 1 WHERE id = ? AND quantity >= 1`
2. Điều kiện: `0 >= 1` → **FALSE** ❌ (vì Khách A đã giảm về 0)
3. UPDATE không thực thi → `rowsAffected = 0`
4. Backend: `rowsAffected == 0` → throw `INSUFFICIENT_STOCK` exception
5. Transaction rollback → **KHÔNG TẠO OrderDetail**

**Kết quả**: 
- ✅ Khách A: Đặt hàng thành công
- ✅ Khách B: Nhận lỗi "Insufficient stock"

## Ưu Điểm Của Giải Pháp

### 1. Atomic Operation
- UPDATE là atomic operation ở database level
- Không cần lock application-level
- Database tự động serialize các request đồng thời

### 2. Không Có Race Condition
- Điều kiện `quantity >= requestedQuantity` được kiểm tra trong cùng 1 câu SQL
- Không có khoảng thời gian giữa "kiểm tra" và "cập nhật"
- First commit wins → người đến trước thành công

### 3. Transaction Safety
- Toàn bộ trong 1 transaction
- Nếu có lỗi → rollback tự động
- Đảm bảo tính nhất quán dữ liệu

### 4. Performance
- Không cần pessimistic lock (chậm)
- Không cần optimistic lock với retry (phức tạp)
- Chỉ 1 câu SQL → nhanh nhất

## Code Implementation

### Repository Method
```java
@Modifying
@Query("UPDATE Product p SET p.quantity = p.quantity - :quantity WHERE p.id = :productId AND p.quantity >= :quantity")
int decreaseProductQuantity(@Param("productId") Long productId, @Param("quantity") Long quantity);
```

### Service Method
```java
@Override
@Transactional
public OrderDetailDTO createOrderDetail(OrderDetailDTO orderDetailDTO) {
    // ... validation ...
    
    // Atomic decrease stock with condition
    int rowsAffected = productRepository.decreaseProductQuantity(
        orderDetailDTO.getProductId(), 
        requestedQuantity
    );
    
    // If rowsAffected == 0, stock is insufficient
    if (rowsAffected == 0) {
        throw new AppException(ErrorCode.INSUFFICIENT_STOCK);
    }
    
    // Stock decreased successfully, create order detail
    // ...
}
```

## Test Cases

### Test Case 1: Đặt hàng vượt quá tồn kho
```
Input: Kho = 20, Order = 21
Expected: Lỗi INSUFFICIENT_STOCK, Stock vẫn = 20
```

### Test Case 2: Race Condition
```
Input: Kho = 1, 2 khách cùng đặt
Expected: 
  - Khách 1: Thành công, Stock = 0
  - Khách 2: Lỗi INSUFFICIENT_STOCK
```

### Test Case 3: Đặt hàng thành công
```
Input: Kho = 20, Order = 10
Expected: Thành công, Stock = 10
```

## Kết Luận

Giải pháp **Conditional UPDATE** là cách tối ưu nhất để giải quyết vấn đề đồng bộ hóa kho hàng:
- ✅ Ngăn chặn stock âm
- ✅ Xử lý race condition
- ✅ Performance tốt
- ✅ Đơn giản, dễ maintain
- ✅ Đảm bảo tính nhất quán dữ liệu

