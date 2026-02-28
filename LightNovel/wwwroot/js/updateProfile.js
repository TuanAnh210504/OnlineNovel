// Image preview function
function previewFile() {
    const fileInput = document.getElementById('profileImage');
    const previewImg = document.getElementById('previewImage');

    if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = function (e) {
            previewImg.src = e.target.result;
        };
        reader.readAsDataURL(fileInput.files[0]);
    } else if (document.getElementById('currentProfileImage').value) {
        previewImg.src = document.getElementById('currentProfileImage').value;
    } else {
        previewImg.src = '/images/defaultprofile.png';
    }
}

// Show success or error message
function showAlert(message, type = 'success') {
    const alertContainer = document.getElementById('alertContainer');
    if (!alertContainer) {
        console.error("Alert container not found!");
        alert(message);
        return;
    }
    const alertClass = type === 'success' ? 'alert-success' : 'alert-danger';
    const iconHtml = type === 'success' ? '<i class="fas fa-check-circle me-2"></i>' : '<i class="fas fa-exclamation-triangle me-2"></i>';

    const alertDiv = document.createElement('div');
    alertDiv.className = `alert ${alertClass} alert-dismissible fade show`;
    alertDiv.setAttribute('role', 'alert');
    alertDiv.innerHTML = `
        ${iconHtml} ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    alertContainer.innerHTML = '';
    alertContainer.appendChild(alertDiv);
}

// Hàm tải dữ liệu profile ban đầu
async function loadUserProfile() {
    try {
        const response = await fetch('/api/UserAPI/profile');
        if (!response.ok) {
            const errorResult = await response.json().catch(() => ({ message: `Error loading profile: ${response.status}` }));
            showAlert(errorResult?.message || `Error loading profile: ${response.status}`, 'error');
            return;
        }
        const data = await response.json();
        console.log("Fetched profile data:", data); // <<< ADD THIS LOG

        document.getElementById('userName').value = data.userName || '';
        document.getElementById('displayName').value = data.displayName || '';
        document.getElementById('email').value = data.email || '';

        const aboutTextarea = document.getElementById('about');
        if (aboutTextarea) {
            aboutTextarea.value = data.about || ''; // Set the value
            console.log("About textarea value set to:", aboutTextarea.value); // <<< ADD THIS LOG
        } else {
            console.error("'about' textarea not found!");
        }

        const currentProfileImageValue = data.profileImage || '/images/defaultprofile.png';
        document.getElementById('currentProfileImage').value = currentProfileImageValue;
        const previewImg = document.getElementById('previewImage');
        if (previewImg) {
            previewImg.src = currentProfileImageValue;
        }
    } catch (error) {
        console.error('Error loading user profile:', error);
        showAlert('Failed to load profile data. Please try again later.', 'error');
    }
}
// Initialize form on document ready
document.addEventListener('DOMContentLoaded', function () {
    loadUserProfile();

    const saveButton = document.getElementById('saveButton');
    const profileForm = document.getElementById('profileForm');
    const profileImageInput = document.getElementById('profileImage');

    if (!saveButton || !profileForm || !profileImageInput) {
        console.error("One or more required form elements are missing from the DOM.");
        return;
    }

    // Handle form submission
    saveButton.addEventListener('click', async function (e) {
        e.preventDefault();
        const formData = new FormData(profileForm);

        saveButton.disabled = true;
        saveButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Saving...';

        let responseOk = false; // Biến để kiểm tra response có ok không cho khối finally

        try {
            const response = await fetch('/api/UserAPI/profile', {
                method: 'POST',
                body: formData,
            });

            const result = await response.json();
            responseOk = response.ok && result.success; // Cập nhật responseOk

            if (responseOk) {
                showAlert('Profile updated successfully!', 'success');

                // Dòng này không còn cần thiết vì chúng ta sẽ chuyển hướng
                // if (result.user && result.user.profileImage) {
                //     document.getElementById('currentProfileImage').value = result.user.profileImage;
                //     const previewImg = document.getElementById('previewImage');
                //     if (previewImg) {
                //         previewImg.src = result.user.profileImage;
                //     }
                // }

                // === ĐÂY LÀ NƠI GẮN LOGIC CHUYỂN HƯỚNG ===
                setTimeout(() => {
                    window.location.href = '/User/Index'; // Hoặc chỉ '/User' nếu routing mặc định là Index
                }, 1500); // Đợi 1.5 giây (1500ms) để người dùng thấy thông báo

            } else {
                let errorMessage = result.message || 'An error occurred. Please try again.';
                if (result.errors && Array.isArray(result.errors) && result.errors.length > 0) {
                    errorMessage = result.errors.join('<br>');
                }
                showAlert(errorMessage, 'error');
            }
        } catch (error) {
            console.error('Error submitting profile:', error);
            showAlert('Failed to connect to the server. Please try again later.', 'error');
        } finally {
            // Chỉ kích hoạt lại nút Save nếu không có chuyển hướng (tức là nếu có lỗi)
            if (!responseOk) {
                saveButton.disabled = false;
                saveButton.textContent = 'Save Changes';
            }
            // Nếu responseOk là true, nút sẽ vẫn disabled trong khi chờ setTimeout chuyển hướng.
            // Người dùng sẽ không thể click lại.
        }
    });

    profileImageInput.addEventListener('change', previewFile);
});