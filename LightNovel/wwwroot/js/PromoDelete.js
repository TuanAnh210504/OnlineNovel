// wwwroot/js/admin/promo-delete.js
$(document).ready(function () {
    const promoId = window.promoDeletePageConfig.promoId;
    const apiUrl = window.promoDeletePageConfig.apiUrlBase + '/' + promoId; // URL để GET và DELETE
    const indexUrl = window.promoDeletePageConfig.indexUrl;
    const antiForgeryToken = $('input[name="__RequestVerificationToken"]').val(); // Lấy token từ form

    function displayPromoDetails(promo) {
        if (!promo) {
            $('#promoDetailsContainer').html('<p class="text-danger">Promo code details not found.</p>');
            $('#deletePromoForm button[type="submit"]').prop('disabled', true); // Vô hiệu hóa nút xóa
            return;
        }

        // Logic hiển thị Status (tương tự như trong View cũ)
        let statusBadge = '';
        if (promo.isActive && new Date(promo.expiryDate) > new Date() && (promo.maxUses === 0 || promo.currentUses < promo.maxUses)) {
            statusBadge = '<span class="badge bg-success">Active</span>';
        } else if (!promo.isActive) {
            statusBadge = '<span class="badge bg-secondary">Disabled</span>';
        } else if (new Date(promo.expiryDate) <= new Date()) {
            statusBadge = '<span class="badge bg-danger">Expired</span>';
        } else if (promo.maxUses > 0 && promo.currentUses >= promo.maxUses) {
            statusBadge = '<span class="badge bg-warning text-dark">Depleted</span>';
        } else {
            statusBadge = '<span class="badge bg-info">Unknown</span>';
        }


        let usageText = `${promo.currentUses} / ${promo.maxUses > 0 ? promo.maxUses : 'Unlimited'}`;
        const expiryDateFormatted = new Date(promo.expiryDate).toLocaleDateString('sv-SE'); // YYYY-MM-DD
        const createdAtFormatted = new Date(promo.createdAt).toLocaleDateString('sv-SE');

        const detailsHtml = `
            <dl class="row">
                <dt class="col-sm-3">Code</dt>
                <dd class="col-sm-9 text-white">${promo.code || 'N/A'}</dd>

                <dt class="col-sm-3">Coins Amount</dt>
                <dd class="col-sm-9 text-white">${promo.coinsAmount || 'N/A'}</dd>

                <dt class="col-sm-3">Expiry Date</dt>
                <dd class="col-sm-9 text-white">${expiryDateFormatted}</dd>

                <dt class="col-sm-3">Status</dt>
                <dd class="col-sm-9 text-white">${statusBadge}</dd>

                <dt class="col-sm-3">Usage</dt>
                <dd class="col-sm-9 text-white">${usageText}</dd>

                <dt class="col-sm-3">Created On</dt>
                <dd class="col-sm-9 text-white">${createdAtFormatted}</dd>

                <dt class="col-sm-3">Created By</dt>
                <dd class="col-sm-9 text-white">${promo.createdBy?.userName || 'Unknown'}</dd>

                ${promo.description ? `
                    <dt class="col-sm-3">Description</dt>
                    <dd class="col-sm-9 text-white">${promo.description}</dd>
                ` : ''}
            </dl>
        `;
        $('#promoDetailsContainer').html(detailsHtml);
    }

    function fetchPromoDetails() {
        $('#promoDetailsContainer').html('<p><i class="fas fa-spinner fa-spin"></i> Loading details...</p>');
        $.ajax({
            url: apiUrl, // GET request đến /api/Admin/PromoApi/{id}
            type: 'GET',
            success: function (response) {
                displayPromoDetails(response);
            },
            error: function (xhr) {
                $('#promoDetailsContainer').html(`<p class="text-danger">Error loading promo code details: ${xhr.responseJSON?.message || xhr.statusText || 'Unknown error'}. Please try again.</p>`);
                $('#deletePromoForm button[type="submit"]').prop('disabled', true);
                console.error("Error fetching promo details:", xhr.responseText);
            }
        });
    }

    // Load chi tiết khi trang tải
    if (promoId) {
        fetchPromoDetails();
    } else {
        $('#promoDetailsContainer').html('<p class="text-danger">No Promo Code ID specified.</p>');
        $('#deletePromoForm button[type="submit"]').prop('disabled', true);
    }


    $('#deletePromoForm').on('submit', function (e) {
        e.preventDefault();

        if (!confirm('Are you absolutely sure you want to delete this promo code? This action cannot be undone.')) {
            return;
        }

        const $submitButton = $(this).find('button[type="submit"]');
        const originalButtonText = $submitButton.html();
        $submitButton.html('<i class="fas fa-spinner fa-spin"></i> Deleting...').prop('disabled', true);

        $.ajax({
            url: apiUrl, // DELETE request đến /api/Admin/PromoApi/{id}
            type: 'DELETE',
            headers: {
                "RequestVerificationToken": antiForgeryToken
            },
            success: function (response) {
                // response từ API có thể là { message: "Promo code deleted successfully." }
                let successMessage = response?.message || 'Promo code deleted successfully!';
                window.location.href = `${indexUrl}?message=${encodeURIComponent(successMessage)}&messageType=success`;
            },
            error: function (xhr) {
                $submitButton.html(originalButtonText).prop('disabled', false);
                // Hiển thị lỗi ở một vị trí nào đó, ví dụ, phía trên form
                const errorHtml = `<div class="alert alert-danger mt-3">Error deleting promo code: ${xhr.responseJSON?.message || xhr.statusText || 'Unknown error'}. Please try again.</div>`;
                $(errorHtml).insertBefore('#deletePromoForm'); // Hoặc một #errorPlaceholder riêng

                console.error("Error deleting promo code:", xhr.responseText);
            }
        });
    });
});