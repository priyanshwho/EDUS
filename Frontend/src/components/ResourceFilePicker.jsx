import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { getResourceFileError, isResourcePdf, RESOURCE_FILE_ACCEPT } from '../utils/resourcePdf';

const PAGE_DRAG_TYPE = 'application/x-edusphere-resource-page';
const pageButtonClass = 'rounded p-2 text-n-2 hover:bg-n-6 disabled:opacity-35';

function PhotoThumbnail({ file }) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return <img src={url || undefined} alt="" className="h-12 w-10 shrink-0 rounded bg-n-8 object-contain" />;
}

export default function ResourceFilePicker({ files, onChange, disabled }) {
  const [selectionError, setSelectionError] = useState('');
  const pdf = files.length === 1 && isResourcePdf(files[0]) ? files[0] : null;
  const photoPages = pdf ? [] : files;

  const selectFiles = (event) => {
    const selected = Array.from(event.target.files);
    event.target.value = '';
    if (!selected.length) return;

    const error = getResourceFileError(selected);
    setSelectionError(error);
    if (error) return;

    onChange(isResourcePdf(selected[0]) ? selected : [...photoPages, ...selected]);
  };

  const removeFile = (index) => {
    setSelectionError('');
    onChange(files.filter((_, i) => i !== index));
  };

  const movePage = (from, to) => {
    if (disabled || from === to || !photoPages[from] || !photoPages[to]) return;
    const reordered = [...photoPages];
    const [page] = reordered.splice(from, 1);
    reordered.splice(to, 0, page);
    onChange(reordered);
  };

  return (
    <div className="space-y-2">
      <label className="relative flex min-h-24 items-center justify-center rounded-xl border-2 border-dashed border-blue-500/40 bg-blue-500/5 p-4 text-center focus-within:ring-2 focus-within:ring-blue-500 hover:bg-blue-500/10">
        <input
          type="file"
          aria-label="Choose a PDF or photos"
          accept={RESOURCE_FILE_ACCEPT}
          multiple
          disabled={disabled}
          onChange={selectFiles}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
        />
        <span>
          <span className="block text-sm font-medium text-blue-400">{photoPages.length ? 'Add more photos' : 'Choose a PDF or photos'}</span>
          <span className="mt-1 block text-xs text-n-4">JPG, PNG, or WebP photos become one PDF. PDF limit: 10 MB.</span>
        </span>
      </label>

      {pdf && (
        <div className="flex items-center gap-2 rounded-lg border border-n-6 p-2">
          <span className="min-w-0 flex-1 truncate text-sm" title={pdf.name}>{pdf.name}</span>
          <button type="button" aria-label="Remove PDF" disabled={disabled} onClick={() => removeFile(0)} className={pageButtonClass}>
            <X size={16} />
          </button>
        </div>
      )}

      {photoPages.length > 0 && (
        <ol aria-label="PDF page order" className="space-y-2">
          {photoPages.map((file, index) => (
            <li
              key={index}
              draggable={!disabled}
              onDragStart={event => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData(PAGE_DRAG_TYPE, String(index));
              }}
              onDragOver={event => {
                if (!disabled && event.dataTransfer.types.includes(PAGE_DRAG_TYPE)) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                }
              }}
              onDrop={event => {
                if (event.dataTransfer.types.includes(PAGE_DRAG_TYPE)) {
                  event.preventDefault();
                  movePage(Number(event.dataTransfer.getData(PAGE_DRAG_TYPE)), index);
                }
              }}
              className="flex items-center gap-2 rounded-lg border border-n-6 p-2"
            >
              <PhotoThumbnail file={file} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-n-4">Page {index + 1}</p>
                <p className="truncate text-sm" title={file.name}>{file.name}</p>
              </div>
              <button type="button" aria-label={`Move page ${index + 1} up`} disabled={disabled || index === 0} onClick={() => movePage(index, index - 1)} className={pageButtonClass}>
                <ArrowUp size={16} />
              </button>
              <button type="button" aria-label={`Move page ${index + 1} down`} disabled={disabled || index === photoPages.length - 1} onClick={() => movePage(index, index + 1)} className={pageButtonClass}>
                <ArrowDown size={16} />
              </button>
              <button type="button" aria-label={`Remove page ${index + 1}`} disabled={disabled} onClick={() => removeFile(index)} className={pageButtonClass}>
                <X size={16} />
              </button>
            </li>
          ))}
        </ol>
      )}

      {selectionError && <p role="alert" className="text-sm text-red-400">{selectionError}</p>}
    </div>
  );
}
