import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ExamGate from './ExamGate';
import { examApi, examError } from './examApi';
import './exam.css';

const EMPTY = {
    boardCode: 'MHT_CET_PCM',
    subjectCode: 'PHY',
    chapterName: '',
    correctOptionKey: 'A',
    stem: '',
    options: ['', '', '', ''],
    solution: '',
};

export default function ExamAdminApp() {
    return (
        <ExamGate>
            <div className="lp-exam">
                <StaffDesk />
            </div>
        </ExamGate>
    );
}

function StaffDesk() {
    const [role, setRole] = useState(null);
    const [denied, setDenied] = useState(false);
    const [form, setForm] = useState(EMPTY);
    const [attempts, setAttempts] = useState([]);
    const [member, setMember] = useState({ email: '', role: 'AUTHOR' });
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        examApi.staffAccess()
            .then((data) => {
                setRole(data.role);
                return examApi.staffAttempts();
            })
            .then((data) => setAttempts(data?.attempts || []))
            .catch((err) => {
                if (err?.response?.status === 403) setDenied(true);
                else setError(examError(err));
            });
    }, []);

    async function createQuestion(event) {
        event.preventDefault();
        setError('');
        setMessage('');
        try {
            await examApi.createQuestion({
                boardCode: form.boardCode,
                subjectCode: form.subjectCode,
                chapterName: form.chapterName,
                correctOptionKey: form.correctOptionKey,
                locales: [{
                    lang: 'en',
                    stem: form.stem,
                    solution: form.solution,
                    options: form.options.map((text, index) => ({ key: 'ABCD'[index], text })),
                }],
            });
            setMessage('Question saved in the bank. It will appear in that chapter and subject test.');
            setForm(EMPTY);
        } catch (err) {
            setError(examError(err));
        }
    }

    async function addMember(event) {
        event.preventDefault();
        setError('');
        try {
            await examApi.addStaff(member);
            setMessage(`Staff role saved for ${member.email}.`);
        } catch (err) {
            setError(examError(err));
        }
    }

    if (denied) {
        return (
            <div className="lp-exam-page">
                <h1>Exam staff</h1>
                <p>This desk is for exam authors and counselors. It is not the main site admin.</p>
                <Link to="/exam">Back to exams</Link>
            </div>
        );
    }

    return (
        <div className="lp-exam-page">
            <div className="lp-exam-top">
                <div className="lp-exam-brand">
                    <img src="/LP_M_logo.png" alt="" />
                    <div>
                        <p className="lp-exam-kicker">LearnProof</p>
                        <h1>Exam staff</h1>
                        <p>{role ? `Signed in as ${role}.` : 'Checking access...'}</p>
                    </div>
                </div>
                <Link to="/exam">Student exams</Link>
            </div>
            {error ? <p className="lp-exam-error">{error}</p> : null}
            {message ? <p>{message}</p> : null}
            <div className="lp-exam-grid">
                <form className="lp-exam-card lp-exam-form" onSubmit={createQuestion}>
                    <strong>Add a question</strong>
                    <select value={form.boardCode} onChange={(event) => setForm({ ...form, boardCode: event.target.value })}>
                        <option value="MHT_CET_PCM">MHT-CET PCM</option>
                        <option value="MHT_CET_PCB">MHT-CET PCB</option>
                        <option value="JEE_MAIN">JEE Main</option>
                        <option value="JEE_ADV">JEE Advanced</option>
                        <option value="NEET">NEET (UG)</option>
                    </select>
                    <select value={form.subjectCode} onChange={(event) => setForm({ ...form, subjectCode: event.target.value })}>
                        <option value="PHY">Physics</option>
                        <option value="CHEM">Chemistry</option>
                        <option value="MATH">Mathematics</option>
                        <option value="BIO">Biology</option>
                    </select>
                    <input placeholder="Chapter" value={form.chapterName} onChange={(event) => setForm({ ...form, chapterName: event.target.value })} required />
                    <textarea rows="4" placeholder="Question. Use $...$ for math." value={form.stem} onChange={(event) => setForm({ ...form, stem: event.target.value })} required />
                    {form.options.map((option, index) => (
                        <input
                            key={index}
                            placeholder={`Option ${'ABCD'[index]}`}
                            value={option}
                            onChange={(event) => {
                                const options = [...form.options];
                                options[index] = event.target.value;
                                setForm({ ...form, options });
                            }}
                            required
                        />
                    ))}
                    <select value={form.correctOptionKey} onChange={(event) => setForm({ ...form, correctOptionKey: event.target.value })}>
                        <option>A</option>
                        <option>B</option>
                        <option>C</option>
                        <option>D</option>
                    </select>
                    <textarea rows="3" placeholder="Solution shown after submit" value={form.solution} onChange={(event) => setForm({ ...form, solution: event.target.value })} />
                    <button className="lp-exam-button lp-exam-button-primary" type="submit">Save question</button>
                </form>
                <div>
                    {role === 'EXAM_ADMIN' ? (
                        <form className="lp-exam-card lp-exam-form" onSubmit={addMember}>
                            <strong>Add staff</strong>
                            <input type="email" placeholder="LearnProof email" value={member.email} onChange={(event) => setMember({ ...member, email: event.target.value })} required />
                            <select value={member.role} onChange={(event) => setMember({ ...member, role: event.target.value })}>
                                <option value="AUTHOR">Author</option>
                                <option value="COUNSELOR">Counselor</option>
                                <option value="EXAM_ADMIN">Exam admin</option>
                            </select>
                            <button className="lp-exam-button" type="submit">Save role</button>
                        </form>
                    ) : null}
                    <div className="lp-exam-card">
                        <strong>Recent attempts</strong>
                        <table className="lp-exam-table">
                            <tbody>
                                {attempts.map((row) => (
                                    <tr key={row.id}>
                                        <td>{row.student?.name}</td>
                                        <td>{row.title}</td>
                                        <td>{row.status}</td>
                                        <td>{row.score == null ? '—' : `${row.score}/${row.maxScore}`}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
