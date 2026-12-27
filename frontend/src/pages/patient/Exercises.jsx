import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import ExerciseMedia from '../../components/ExerciseMedia';
import { ExerciseInstructions } from '../../components/ExerciseInstructions';
import { getMyExercises } from '../../services/api';

export default function PatientExercises() {
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyExercises()
      .then(({ data }) => setExercises(data))
      .catch(err => setError(err.response?.data?.message || 'Failed to load exercises'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Exercises</h1>
            <div className="page-subtitle">Exercise guidance shared with you by your physiotherapist.</div>
          </div>
        </div>
        <div className="page-body">
          {loading && <div style={{ color: '#64748b' }}>Loading your exercises...</div>}
          {!loading && error && <div className="status-message error" role="alert">{error}</div>}
          {!loading && !error && exercises.length === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🏃</div>
              <div style={{ color: '#64748b' }}>No exercises have been assigned to you yet.</div>
            </div>
          )}
          <div className="exercise-grid exercise-grid-patient">
            {exercises.map(exercise => (
              <article key={exercise._id} className="card exercise-card exercise-card-patient">
                <ExerciseMedia media={exercise.media} title={exercise.title} />
                <h2 style={{ fontSize: '1.15rem', margin: '0 0 10px' }}>{exercise.title}</h2>
                <ExerciseInstructions value={exercise.description} />
              </article>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
