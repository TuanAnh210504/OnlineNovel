// Chapter API Client for ChapterApiController
const ChapterApiClient = {
    // Base URL with scheme and host
    getBaseUrl: function() {
        return window.location.origin; // Returns e.g. "https://example.com"
    },
    
    // Debug method to log API calls
    logApiCall: function(url, params = {}) {
        console.log(`API Call: ${url}`, params);
    },
    getCsrfToken: function () { // Helper to get token, assumes meta tag exists
        return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    },
    // Lấy danh sách chapter theo novel
    getChapters: async function (novelId, page = 1, searchTerm = "", sortOrder = "number_asc", searchType = "") {
        try {
            const params = new URLSearchParams();
            params.append('page', page);
            if (searchTerm) params.append('searchTerm', searchTerm);
            if (sortOrder) params.append('sortOrder', sortOrder);
            if (searchType) params.append('searchType', searchType);

            const url = `${this.getBaseUrl()}/api/Admin/ChapterApi/GetChapters/${novelId}?${params.toString()}`;
            this.logApiCall(url, { novelId, page, searchTerm, sortOrder, searchType });
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                throw new Error(`HTTP error! Status: ${response.status}, Message: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error fetching chapters:', error);
            throw error;
        }
    },

    // Lấy thông tin để tạo chapter mới
    getCreateInfo: async function (novelId) {
        try {
            const url = `${this.getBaseUrl()}/api/Admin/ChapterApi/GetCreateInfo/${novelId}`;
            this.logApiCall(url, { novelId });
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                throw new Error(`HTTP error! Status: ${response.status}, Message: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error fetching create info:', error);
            throw error;
        }
    },

    // Lấy thông tin chi tiết của chapter
    getChapter: async function (chapterId) {
        try {
            const url = `${this.getBaseUrl()}/api/Admin/ChapterApi/GetChapter/${chapterId}`;
            this.logApiCall(url, { chapterId });
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                throw new Error(`HTTP error! Status: ${response.status}, Message: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error fetching chapter details:', error);
            throw error;
        }
    },

    createChapter: async function (chapterData) {
        try {
            const url = `${this.getBaseUrl()}/api/Admin/ChapterApi/Create`;
            this.logApiCall(url, { chapterData });
            const token = this.getCsrfToken(); // Get token

            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'RequestVerificationToken': token // ADDED CSRF TOKEN
                },
                body: JSON.stringify(chapterData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                throw new Error(`HTTP error! Status: ${response.status}, Message: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error creating chapter:', error);
            throw error;
        }
    },

    updateChapter: async function (chapterId, chapterData) {
        try {
            const url = `${this.getBaseUrl()}/api/Admin/ChapterApi/Edit/${chapterId}`;
            this.logApiCall(url, { chapterId, chapterData });
            const token = this.getCsrfToken(); // Get token

            const response = await fetch(url, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'RequestVerificationToken': token // ADDED CSRF TOKEN
                },
                body: JSON.stringify(chapterData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                throw new Error(`HTTP error! Status: ${response.status}, Message: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error updating chapter:', error);
            throw error;
        }
    },

    deleteChapter: async function (chapterId) {
        try {
            const url = `${this.getBaseUrl()}/api/Admin/ChapterApi/Delete/${chapterId}`;
            this.logApiCall(url, { chapterId });
            const token = this.getCsrfToken(); // Get token

            const response = await fetch(url, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json',
                    'RequestVerificationToken': token // ADDED CSRF TOKEN
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                throw new Error(`HTTP error! Status: ${response.status}, Message: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error deleting chapter:', error);
            throw error;
        }
    },

    // Lấy tất cả chapter của một novel 
    getChaptersByNovel: async function (novelId) {
        try {
            const url = `${this.getBaseUrl()}/api/Admin/ChapterApi/GetChaptersByNovel/${novelId}`;
            this.logApiCall(url, { novelId });
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                throw new Error(`HTTP error! Status: ${response.status}, Message: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error fetching chapters by novel:', error);
            throw error;
        }
    }

}; 