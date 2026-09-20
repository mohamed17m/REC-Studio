import { useState, useEffect, useRef } from 'react';

export default function SearchableSelect({ options, value, onChange, placeholder, required }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);

  // Find the selected option's label
  const selectedOption = options.find(opt => String(opt.id) === String(value));
  const displayValue = selectedOption ? `${selectedOption.name} ${selectedOption.phone ? `(${selectedOption.phone})` : ''}` : '';

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter(opt => {
    const term = searchTerm.toLowerCase();
    return (
      opt.name.toLowerCase().includes(term) ||
      (opt.phone && opt.phone.includes(term))
    );
  });

  const handleSelect = (option) => {
    onChange({ target: { value: option.id } });
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="searchable-select-container" ref={containerRef}>
      <div 
        className={`form-input searchable-select-display ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <span style={{ color: displayValue ? 'inherit' : 'var(--color-text-muted)' }}>
          {displayValue || placeholder}
        </span>
        <span style={{ fontSize: '12px', opacity: 0.5 }}>{isOpen ? '▲' : '▼'}</span>
      </div>

      {isOpen && (
        <div className="searchable-select-dropdown">
          <div className="searchable-select-search-wrapper">
            <input
              autoFocus
              type="text"
              className="form-input searchable-select-search"
              placeholder="ابحث بالاسم أو رقم التلفون..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div className="searchable-select-results">
            {filteredOptions.length > 0 ? (
              filteredOptions.map(option => (
                <div
                  key={option.id}
                  className={`searchable-select-item ${String(option.id) === String(value) ? 'selected' : ''}`}
                  onClick={() => handleSelect(option)}
                >
                  <div className="searchable-select-item-name">{option.name}</div>
                  {option.phone && <div className="searchable-select-item-phone">{option.phone}</div>}
                </div>
              ))
            ) : (
              <div className="searchable-select-no-results">لا توجد نتائج</div>
            )}
          </div>
        </div>
      )}
      
      {/* Hidden input for form requirement */}
      <input 
        type="hidden" 
        value={value} 
        required={required} 
      />
    </div>
  );
}
