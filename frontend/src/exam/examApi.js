import socialApi from '../api/socialApi';

export const examApi = {
    catalog: () => socialApi.get('/exam/catalog').then((res) => res.data),
    profile: () => socialApi.get('/exam/profile').then((res) => res.data),
    saveProfile: (body) => socialApi.put('/exam/profile', body).then((res) => res.data),
    progress: () => socialApi.get('/exam/progress').then((res) => res.data),
    mistakes: (boardCode) => socialApi.get('/exam/mistakes', { params: { boardCode } }).then((res) => res.data),
    start: (body) => socialApi.post('/exam/attempts', body).then((res) => res.data),
    state: (id) => socialApi.get(`/exam/attempts/${id}`).then((res) => res.data),
    action: (id, body) => socialApi.post(`/exam/attempts/${id}/action`, body).then((res) => res.data),
    submit: (id) => socialApi.post(`/exam/attempts/${id}/submit`).then((res) => res.data),
    tab: (id) => socialApi.post(`/exam/attempts/${id}/tab`).then((res) => res.data),
    staffAccess: () => socialApi.get('/exam/staff/access').then((res) => res.data),
    createQuestion: (body) => socialApi.post('/exam/staff/questions', body).then((res) => res.data),
    staffAttempts: () => socialApi.get('/exam/staff/attempts').then((res) => res.data),
    addStaff: (body) => socialApi.post('/exam/staff/members', body).then((res) => res.data),
    getQuestionLocale: (id, lang) => socialApi.get(`/exam/questions/${id}/locale`, { params: { lang } }).then((res) => res.data),
};

export function examError(error) {
    return error?.response?.data?.error || error?.message || 'Something went wrong.';
}
