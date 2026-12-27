import { useRef, useState } from 'react';

const bulletPattern = /^(\s*)[-*]\s+(.*)$/;

function renderInlineText(text, keyPrefix) {
  return text.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

function renderList(nodes, keyPrefix) {
  return (
    <ul key={keyPrefix}>
      {nodes.map((node, index) => (
        <li key={`${keyPrefix}-${index}`}>
          {renderInlineText(node.text, `${keyPrefix}-${index}`)}
          {node.children.length > 0 && renderList(node.children, `${keyPrefix}-${index}-nested`)}
        </li>
      ))}
    </ul>
  );
}

function createListTree(lines) {
  const roots = [];
  const stack = [];

  lines.forEach(line => {
    const match = line.match(bulletPattern);
    if (!match) return;

    const desiredLevel = Math.floor(match[1].replace(/\t/g, '  ').length / 2);
    const level = Math.min(desiredLevel, stack.length);
    const node = { text: match[2], children: [] };
    if (level === 0) roots.push(node);
    else stack[level - 1].children.push(node);
    stack.length = level;
    stack.push(node);
  });

  return roots;
}

export function ExerciseInstructions({ value, className = 'exercise-description' }) {
  const lines = (value || '').split('\n');
  const content = [];

  for (let index = 0; index < lines.length;) {
    if (bulletPattern.test(lines[index])) {
      const listLines = [];
      while (index < lines.length && bulletPattern.test(lines[index])) {
        listLines.push(lines[index]);
        index += 1;
      }
      content.push(renderList(createListTree(listLines), `list-${index}`));
      continue;
    }

    content.push(
      <span key={`text-${index}`}>
        {renderInlineText(lines[index], `text-${index}`)}
        {index < lines.length - 1 && <br />}
      </span>
    );
    index += 1;
  }

  return <div className={className}>{content}</div>;
}

export default function ExerciseInstructionsField({
  id,
  label,
  value,
  onChange,
  rows = 5,
  maxLength = 5000,
  placeholder,
  required = false,
}) {
  const textareaRef = useRef(null);
  const [formattingError, setFormattingError] = useState('');

  const applyFormatting = format => {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;

    if (format === 'bold') {
      const selected = value.slice(start, end) || 'bold text';
      const nextValue = `${value.slice(0, start)}**${selected}**${value.slice(end)}`;
      if (nextValue.length > maxLength) {
        setFormattingError(`Formatting cannot exceed ${maxLength} characters.`);
        return;
      }
      setFormattingError('');
      onChange(nextValue);
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
        textareaRef.current?.setSelectionRange(start + 2, start + 2 + selected.length);
      });
      return;
    }

    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const selectionEnd = end > start ? end - 1 : end;
    const followingLineBreak = value.indexOf('\n', selectionEnd);
    const lineEnd = followingLineBreak === -1 ? value.length : followingLineBreak;
    const selectedLines = value.slice(lineStart, lineEnd).split('\n');
    const nonEmptyLines = selectedLines.filter(line => line.trim());
    const isAlreadyFormatted = nonEmptyLines.length > 0 && nonEmptyLines.every(line => (
      format === 'bullet'
        ? /^\s*[-*]\s+/.test(line)
        : /^\s{2,}[-*]\s+/.test(line)
    ));

    const formattedLines = selectedLines.map(line => {
      if (!line.trim()) return line;
      if (isAlreadyFormatted) {
        return format === 'bullet'
          ? line.replace(/^\s*[-*]\s+/, '')
          : line.replace(/^\s{2,}[-*]\s+/, '');
      }
      const text = line.replace(/^\s*(?:[-*]\s+)?/, '');
      return format === 'bullet' ? `- ${text}` : `  - ${text}`;
    });
    const formattedText = formattedLines.join('\n');
    const nextValue = `${value.slice(0, lineStart)}${formattedText}${value.slice(lineEnd)}`;
    if (nextValue.length > maxLength) {
      setFormattingError(`Formatting cannot exceed ${maxLength} characters.`);
      return;
    }
    setFormattingError('');
    onChange(nextValue);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(lineStart, lineStart + formattedText.length);
    });
  };

  return (
    <div className="form-group exercise-instructions-field">
      <label htmlFor={id}>{label}</label>
      <div className="exercise-format-toolbar" role="toolbar" aria-label="Instruction formatting">
        <button type="button" className="btn btn-sm btn-outline" onClick={() => applyFormatting('bold')}>
          <strong>B</strong> Bold
        </button>
        <button type="button" className="btn btn-sm btn-outline" onClick={() => applyFormatting('bullet')}>
          Bullet points
        </button>
        <button type="button" className="btn btn-sm btn-outline" onClick={() => applyFormatting('subpoint')}>
          Sub-points
        </button>
      </div>
      <textarea
        ref={textareaRef}
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        onChange={event => onChange(event.target.value)}
        onInput={() => setFormattingError('')}
        placeholder={placeholder}
        required={required}
      />
      {formattingError && <div className="exercise-format-error" role="alert">{formattingError}</div>}
    </div>
  );
}
