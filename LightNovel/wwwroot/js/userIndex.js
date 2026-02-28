document.addEventListener('DOMContentLoaded', function() {
    // Show loading state
    const loadingElements = document.querySelectorAll('#userName, #userEmail, #displayName, #about, #registered, #lastActivity');
    loadingElements.forEach(el => {
        el.textContent = 'Loading...';
        el.classList.add('loading-text');
    });

    // Fetch user profile data
    fetchUserProfile();
});

/**
 * Fetch and display user profile information
 */
function fetchUserProfile() {
    fetch('/api/UserAPI/profile')
        .then(res => {
            if (!res.ok) {
                throw new Error('Network response was not ok');
            }
            return res.json();
        })
        .then(data => {
            if (data) {
                // Update profile information
                updateProfileData(data);
            }
        })
        .catch(error => {
            console.error('Error fetching profile:', error);
            showErrorMessage('Error loading user information. Please try again later.');
        });
}

/**
 * Update profile information with data from API
 * @param {Object} data - User profile data
 */
function updateProfileData(data) {
    // Update text fields
    document.getElementById('userName').innerText = data.userName || 'Not set';
    document.getElementById('userEmail').innerText = data.email || 'Not set';
    document.getElementById('displayName').innerText = data.displayName || data.userName || 'Not set';
    document.getElementById('about').innerText = data.about || 'No information provided.';
    
    // Format dates
    if (data.registered) {
        const registeredDate = new Date(data.registered);
        document.getElementById('registered').innerText = formatDate(registeredDate, true);
    } else {
        document.getElementById('registered').innerText = 'Not available';
    }

    if (data.lastActivity) {
        const lastActivityDate = new Date(data.lastActivity);
        document.getElementById('lastActivity').innerText = formatDate(lastActivityDate, false);
    } else {
        document.getElementById('lastActivity').innerText = 'Not available';
    }

    // Update profile image
    const profileImage = document.getElementById('profileImage');
    if (data.profileImage) {
        profileImage.src = data.profileImage;
    } else {
        profileImage.src = '/images/default-user.png';
    }

    // Remove loading class from all elements
    document.querySelectorAll('.loading-text').forEach(el => {
        el.classList.remove('loading-text');
    });
}

/**
 * Format date for display
 * @param {Date} date - Date to format
 * @param {boolean} dateOnly - Whether to show date only or date and time
 * @returns {string} Formatted date string
 */
function formatDate(date, dateOnly = false) {
    if (dateOnly) {
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    } else {
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
}

/**
 * Display error message in the profile container
 * @param {string} message - Error message to display
 */
function showErrorMessage(message) {
    const userProfile = document.getElementById('userProfile');
    userProfile.innerHTML = `
        <div class="alert alert-danger">
            <i class="fas fa-exclamation-circle me-2"></i> ${message}
        </div>
    `;
} 