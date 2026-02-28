// wwwroot/js/admin/promo-edit.js
$(document).ready(function () {
    const promoId = window.promoEditPageConfig.promoId;
    const apiUrl = window.promoEditPageConfig.apiUrlBase + '/' + promoId; // URL GET và PUT
    const indexUrl = window.promoEditPageConfig.indexUrl;
    const antiForgeryToken = $('input[name="__RequestVerificationToken"]').val();

    function populateForm(promo) {
        if (!promo) {
            $('#editPromoForm').html('<p class="text-danger">Could not load promo code data.</p>');
            return;
        }
        $('#Id').val(promo.id); // Quan trọng: ID phải có trong form data gửi đi khi PUT
        $('#Code').val(promo.code);
        $('#CoinsAmount').val(promo.coinsAmount);

        // Định dạng ExpiryDate cho input datetime-local
        if (promo.expiryDate) {
            const expiry = new Date(promo.expiryDate);
            // Điều chỉnh múi giờ nếu cần trước khi toISOString, hoặc đảm bảo server xử lý UTC đúng
            // Thông thường, datetime-local mong đợi thời gian local
            const localISOTime = new Date(expiry.getTime() - (expiry.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
            $('#ExpiryDate').val(localISOTime);
        }

        $('#IsActive').prop('checked', promo.isActive);
        $('#MaxUses').val(promo.maxUses);
        $('#CurrentUses').val(promo.currentUses); // Input này là readonly
        $('#Description').val(promo.description || '');

        // Các trường ẩn CreatedAt và CreatedById không cần điền từ đây,
        // vì DTO update không yêu cầu và server không nên cho phép cập nhật chúng.
    }

    function fetchPromoDetails() {
        $('#editPromoForm').prepend('<p id="loadingMessage"><i class="fas fa-spinner fa-spin"></i> Loading promo code data...</p>');
        $.ajax({
            url: apiUrl, // GET /api/Admin/PromoApi/{id}
            type: 'GET',
            success: function (response) {
                $('#loadingMessage').remove();
                populateForm(response);
            },
            error: function (xhr) {
                $('#loadingMessage').remove();
                $('#editPromoForm').prepend(`<div class="alert alert-danger">Error loading data: ${xhr.responseJSON?.message || xhr.statusText || 'Unknown error'}.</div>`);
                $('button[type="submit"]').prop('disabled', true);
                console.error("Error fetching promo details for edit:", xhr.responseText);
            }
        });
    }

    if (promoId) {
        fetchPromoDetails();
    } else {
        $('#editPromoForm').html('<p class="text-danger">No Promo Code ID specified.</p>');
    }

    $('#editPromoForm').on('submit', function (e) {
        e.preventDefault();
        clearValidationErrors();

        const promoData = {
            Id: parseInt($('#Id').val(), 10), // Lấy Id từ input ẩn
            Code: $('#Code').val(),
            CoinsAmount: parseInt($('#CoinsAmount').val(), 10),
            ExpiryDate: $('#ExpiryDate').val(),
            IsActive: $('#IsActive').is(':checked'),
            MaxUses: parseInt($('#MaxUses').val(), 10),
            Description: $('#Description').val()
            // CurrentUses không gửi đi vì readonly và DTO update không có (trừ khi bạn cố ý cho phép)
        };

        const $submitButton = $(this).find('button[type="submit"]');
        const originalButtonText = $submitButton.html();
        $submitButton.html('<i class="fas fa-spinner fa-spin"></i> Saving...').prop('disabled', true);

        $.ajax({
            url: apiUrl, // PUT /api/Admin/PromoApi/{id}
            type: 'PUT',
            contentType: 'application/json',
            data: JSON.stringify(promoData),
            headers: {
                "RequestVerificationToken": antiForgeryToken
            },
            success: function (response) {
                let successMessage = `Promo code "${response.code}" updated successfully!`;
                window.location.href = `${indexUrl}?message=${encodeURIComponent(successMessage)}&messageType=success`;
            },
            error: function (xhr) {
                $submitButton.html(originalButtonText).prop('disabled', false);
                if (xhr.status === 400 && xhr.responseJSON) {
                    displayServerValidationErrors(xhr.responseJSON); // Dùng lại hàm từ promo-create.js nếu tách ra global
                } else if (xhr.status === 409) { // Conflict
                    $('#form-summary-errors').html(`<div class="alert alert-warning">${xhr.responseJSON?.message || 'Conflict detected. Please refresh.'}</div>`).show();
                }
                else {
                    $('#form-summary-errors').html(`<div class="alert alert-danger">An unexpected error occurred: ${xhr.responseJSON?.message || xhr.statusText || 'Unknown error'}.</div>`).show();
                }
                console.error("Error updating promo code:", xhr.responseText);
            }
        });
    });

    function clearValidationErrors() {
        $('.text-danger.field-validation-error').text('');
        $('#form-summary-errors').empty().hide();
        $('#editPromoForm .form-control, #editPromoForm .form-check-input').removeClass('is-invalid');
    }

    function displayServerValidationErrors(errors) {
        // (Sao chép hàm displayServerValidationErrors từ promo-create.js hoặc tạo hàm global)
        // ... (Nội dung hàm tương tự như trong promo-create.js, đảm bảo nó tồn tại) ...
        // Ví dụ đơn giản:
        let summaryErrorsHtml = '<ul>';
        let hasSummaryError = false;

        for (const fieldName in errors) {
            if (errors.hasOwnProperty(fieldName)) {
                let fieldErrorMessages = errors[fieldName];
                if (!Array.isArray(fieldErrorMessages)) {
                    fieldErrorMessages = [fieldErrorMessages];
                }

                fieldErrorMessages.forEach(errorMessage => {
                    if (fieldName && fieldName !== "$") { // Thường lỗi model-level có key là "$" hoặc rỗng
                        let targetIdBase = fieldName.charAt(0).toUpperCase() + fieldName.slice(1);
                        const $targetSpan = $(`#${targetIdBase}-error, #${fieldName}-error`);
                        if ($targetSpan.length) {
                            $targetSpan.text(errorMessage).show();
                            $targetSpan.closest('.form-group').find('.form-control, .form-check-input').addClass('is-invalid');
                        } else {
                            summaryErrorsHtml += `<li>${fieldName}: ${errorMessage}</li>`;
                            hasSummaryError = true;
                        }
                    } else {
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

    // Xóa class is-invalid khi người dùng tương tác lại với input
    $('#editPromoForm .form-control, #editPromoForm .form-check-input').on('input change focus', function () {
        $(this).removeClass('is-invalid');
        $(this).closest('.form-group').find('.field-validation-error').text('').hide();
    });

});