// wwwroot/js/admin/promo-create.js
$(document).ready(function () {
    const apiUrl = window.promoCreatePageConfig.apiUrl;
    const indexUrl = window.promoCreatePageConfig.indexUrl;
    const antiForgeryToken = $('input[name="__RequestVerificationToken"]').val(); // Lấy token

    // Thiết lập giá trị mặc định cho ExpiryDate nếu cần
    // input type="datetime-local" cần giá trị dạng "YYYY-MM-DDTHH:mm"
    const $expiryDateInput = $('#ExpiryDate');
    if (!$expiryDateInput.val()) {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); // Điều chỉnh múi giờ
        now.setMonth(now.getMonth() + 1); // Thêm 1 tháng
        $expiryDateInput.val(now.toISOString().slice(0, 16));
    }


    $('#createPromoForm').on('submit', function (e) {
        e.preventDefault();
        clearValidationErrors();

        const promoData = {
            Code: $('#Code').val(),
            CoinsAmount: parseInt($('#CoinsAmount').val(), 10),
            ExpiryDate: $('#ExpiryDate').val(), // Đảm bảo đây là định dạng ISO 8601 mà server hiểu
            IsActive: $('#IsActive').is(':checked'),
            MaxUses: parseInt($('#MaxUses').val(), 10),
            Description: $('#Description').val(),
            // Id, CreatedAt, CreatedById sẽ được server xử lý
        };

        // Client-side validation đơn giản (tùy chọn)
        if (!promoData.Code) {
            displayValidationError('Code', 'Promo code is required.');
            // return; // Hoặc để server validate
        }
        if (isNaN(promoData.CoinsAmount) || promoData.CoinsAmount <= 0) {
            displayValidationError('CoinsAmount', 'Coins amount must be a positive number.');
            // return;
        }
        if (!promoData.ExpiryDate) {
            displayValidationError('ExpiryDate', 'Expiry date is required.');
            // return;
        }


        const $submitButton = $(this).find('button[type="submit"]');
        const originalButtonText = $submitButton.html();
        $submitButton.html('<i class="fas fa-spinner fa-spin"></i> Creating...').prop('disabled', true);


        $.ajax({
            url: apiUrl,
            type: 'POST',
            contentType: 'application/json', // Quan trọng khi gửi JSON
            data: JSON.stringify(promoData),
            headers: {
                "RequestVerificationToken": antiForgeryToken // Gửi token
            },
            success: function (response, status, xhr) { // response là promoCode object đã tạo
                // Chuyển hướng đến trang Index với thông báo thành công qua query string
                let successMessage = `Promo code "${response.code}" created successfully!`;
                window.location.href = `${indexUrl}?message=${encodeURIComponent(successMessage)}&messageType=success`;
            },
            error: function (xhr, status, error) {
                $submitButton.html(originalButtonText).prop('disabled', false);
                if (xhr.status === 400 && xhr.responseJSON) {
                    // Lỗi validation từ server (ModelState)
                    displayServerValidationErrors(xhr.responseJSON);
                } else {
                    // Lỗi khác
                    $('#form-summary-errors').html(`
                        <div class="alert alert-danger">
                            An unexpected error occurred: ${xhr.responseJSON?.message || xhr.statusText || 'Unknown error'}. Please try again.
                        </div>`).show();
                }
                console.error("Error creating promo code:", xhr.responseText);
            }
        });
    });

    function clearValidationErrors() {
        $('.text-danger.field-validation-error').text(''); // Xóa lỗi từng field
        $('#form-summary-errors').empty().hide(); // Xóa lỗi tổng hợp
    }

    function displayValidationError(fieldName, message) {
        $(`#${fieldName}-error`).text(message); // Giả sử span lỗi có id là "FieldName-error"
    }

    // Trong file wwwroot/js/admin/promo-create.js

    function displayServerValidationErrors(errors) {
        let summaryErrorsHtml = '<ul>';
        let hasSummaryError = false;

        for (const fieldName in errors) {
            if (errors.hasOwnProperty(fieldName)) {
                let fieldErrorMessages = errors[fieldName];

                // ---- SỬA ĐỔI Ở ĐÂY ----
                // Kiểm tra xem fieldErrorMessages có phải là mảng không.
                // Nếu không, tạo một mảng chứa chính nó.
                if (!Array.isArray(fieldErrorMessages)) {
                    fieldErrorMessages = [fieldErrorMessages]; // Chuyển chuỗi đơn thành mảng một phần tử
                }
                // ---- KẾT THÚC SỬA ĐỔI ----

                fieldErrorMessages.forEach(errorMessage => {
                    if (fieldName) {
                        let targetIdBase = fieldName.charAt(0).toUpperCase() + fieldName.slice(1);
                        // Thử các biến thể phổ biến của tên ID (PascalCase, camelCase)
                        let targetSelectors = [
                            `#${targetIdBase}-error`, // Ví dụ: #Code-error
                            `#${fieldName}-error`,     // Ví dụ: #code-error (nếu server trả về camelCase)
                            `[data-valmsg-for="${targetIdBase}"]`, // Nếu dùng Unobtrusive Validation span
                            `[data-valmsg-for="${fieldName}"]`
                        ];

                        let foundTarget = false;
                        for (const selector of targetSelectors) {
                            const $targetElement = $(selector);
                            if ($targetElement.length) {
                                $targetElement.text(errorMessage).show();
                                // Bootstrap 5 thêm class is-invalid cho input, input-group
                                $targetElement.closest('.form-group').find('.form-control, .form-check-input').addClass('is-invalid');
                                foundTarget = true;
                                break; // Tìm thấy, thoát vòng lặp selector
                            }
                        }

                        if (!foundTarget) {
                            // Nếu không tìm thấy span cho field, thêm vào summary
                            summaryErrorsHtml += `<li>${fieldName}: ${errorMessage}</li>`;
                            hasSummaryError = true;
                        }
                    } else { // Lỗi model-level (key là chuỗi rỗng "" hoặc một key đặc biệt như "$")
                        summaryErrorsHtml += `<li>${errorMessage}</li>`;
                        hasSummaryError = true;
                    }
                });
            }
        }
        summaryErrorsHtml += '</ul>';

        if (hasSummaryError) {
            $('#form-summary-errors').html(`<div class="alert alert-danger">${summaryErrorsHtml}</div>`).show();
        }
    }

    // Thêm hàm clear is-invalid khi focus hoặc nhập liệu lại
    $(document).ready(function () {
        // ... (code hiện tại của bạn) ...

        // Xóa class is-invalid khi người dùng tương tác lại với input
        $('#createPromoForm .form-control, #createPromoForm .form-check-input').on('input change focus', function () {
            $(this).removeClass('is-invalid');
            // Cũng có thể xóa thông báo lỗi cụ thể của field đó
            $(this).closest('.form-group').find('.field-validation-error').text('').hide();
        });

        // ... (code hiện tại của bạn) ...
    });
});