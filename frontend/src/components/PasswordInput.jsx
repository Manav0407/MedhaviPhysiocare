import { useState } from 'react';
import { FiEye, FiEyeOff } from 'react-icons/fi';

export default function PasswordInput({ buttonLabel = 'password', ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const id = inputProps.id;

  return (
    <div className="password-input-wrapper">
      <input {...inputProps} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-visibility-button"
        onClick={() => setVisible(value => !value)}
        aria-label={`${visible ? 'Hide' : 'Show'} ${buttonLabel}`}
        aria-controls={id}
        aria-pressed={visible}
      >
        {visible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
      </button>
    </div>
  );
}
