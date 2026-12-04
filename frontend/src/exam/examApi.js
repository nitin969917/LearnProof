import axios from 'axios';

const base = () => import.meta.env.VITE_BACKEND_URL || 'https://api.learnproofai.com';

function client() {
    const token = localStorage.getItem('google_token');
    return axios.create({
        baseURL: `${base()}/api/exam`,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
}

export const examApi = {
    catalog: () => client().get('/catalog').then((res) => res.data),
    profile: () => client().get('/profile').then((res) => res.data),
    saveProfile: (body) => client().put('/profile', body).then((res) => res.data),
    progress: () => client().get('/progress').then((res) => res.data),
    mistakes: (boardCode) => client().get('/mistakes', { params: { boardCode } }).then((res) => res.data),
    start: (body) => client().post('/attempts', body).then((res) => res.data),
    state: (id) => client().get(`/attempts/${id}`).then((res) => res.data),
    action: (id, body) => client().post(`/attempts/${id}/action`, body).then((res) => res.data),
    submit: (id) => client().post(`/attempts/${id}/submit`).then((res) => res.data),
    tab: (id) => client().post(`/attempts/${id}/tab`).then((res) => res.data),
    staffAccess: () => client().get('/staff/access').then((res) => res.data),
    createQuestion: (body) => client().post('/staff/questions', body).then((res) => res.data),
    staffAttempts: () => client().get('/staff/attempts').then((res) => res.data),
    addStaff: (body) => client().post('/staff/members', body).then((res) => res.data),
    getQuestionLocale: (id, lang) => client().get(`/questions/${id}/locale`, { params: { lang } }).then((res) => res.data),
};

export function examError(error) {
    return error?.response?.data?.error || error?.message || 'Something went wrong.';
}
