import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useStudio } from '../context/StudioContext';

export const CreateProjectPage: React.FC = () => {
  const { createProject, loadDemoProject, uploadMediaFiles, uploadProgress, navigate, showToast } =
    useStudio();
  const [name, setName] = useState('Untitled Studio Project');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'YouTube' | 'Commercial' | 'Podcast' | 'Reel' | 'Travel'>('Commercial');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1' | '4:5'>('16:9');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '4K'>('1080p');
  const [fps, setFps] = useState<24 | 30 | 60>(24);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setQueuedFiles((prev) => [...prev, ...files]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      await createProject({
        name: name.trim(),
        description: description.trim() || 'Blank timeline project ready for imported media.',
        type,
        aspectRatio,
        resolution,
        fps,
      });
      if (queuedFiles.length > 0) {
        await uploadMediaFiles(queuedFiles);
      }
      showToast(`Created blank project "${name.trim()}"`);
      navigate('/editor');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadDemo = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await loadDemoProject();
      navigate('/editor');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Create New Project"
      breadcrumbs={['Northstar Studio', 'New Project']}
      actions={
        <button
          type="button"
          onClick={handleLoadDemo}
          disabled={submitting}
          className="px-3 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary font-label text-label-sm text-on-surface"
        >
          Load Optional Demo Project
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto flex flex-col gap-6">
        <div className="rounded-xl border border-outline bg-surface p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Blank Project Setup</h2>
              <p className="text-body-sm text-on-surface-variant">
                Initializes with an empty Media Library and empty 9-track timeline (no preloaded sample clips).
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-primary-container text-on-primary-container font-mono text-[10px]">
              CLEAN START
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Project Title
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Format Category
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as typeof type)}
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface"
              >
                <option value="Commercial">Commercial</option>
                <option value="YouTube">YouTube</option>
                <option value="Travel">Travel</option>
                <option value="Podcast">Podcast</option>
                <option value="Reel">Reel</option>
              </select>
            </div>
            <div>
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Timeline Frame Rate
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([24, 30, 60] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setFps(rate)}
                    className={`py-2 rounded-lg border font-mono text-xs ${
                      fps === rate
                        ? 'bg-primary-container text-on-primary-container border-primary'
                        : 'bg-surface-container-low text-on-surface-variant border-outline'
                    }`}
                  >
                    {rate} fps
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Editorial Brief / Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your video edit or leave blank..."
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline text-body-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>

        {/* Aspect Ratio & Resolution */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-outline bg-surface p-6">
            <h2 className="font-headline text-title-md text-on-surface mb-3">Aspect Ratio</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {([
                { ar: '16:9', label: 'Widescreen' },
                { ar: '9:16', label: 'Vertical Reels' },
                { ar: '1:1', label: 'Square Feed' },
                { ar: '4:5', label: 'Portrait Social' },
              ] as const).map((item) => (
                <button
                  key={item.ar}
                  type="button"
                  onClick={() => setAspectRatio(item.ar)}
                  className={`p-3 rounded-lg border text-left ${
                    aspectRatio === item.ar
                      ? 'border-primary bg-primary-container/40 text-on-surface'
                      : 'border-outline bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  <span className="font-mono text-sm font-semibold block">{item.ar}</span>
                  <span className="text-[11px]">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-outline bg-surface p-6">
            <h2 className="font-headline text-title-md text-on-surface mb-3">Mastering Resolution</h2>
            <div className="flex flex-col gap-2.5">
              {([
                { res: '720p', desc: '1280×720 Lightweight Proxy' },
                { res: '1080p', desc: '1920×1080 Full HD Standard' },
                { res: '4K', desc: '3840×2160 Ultra HD Mastering' },
              ] as const).map((item) => (
                <button
                  key={item.res}
                  type="button"
                  onClick={() => setResolution(item.res)}
                  className={`p-3 rounded-lg border flex items-center justify-between text-left ${
                    resolution === item.res
                      ? 'border-primary bg-primary-container/40 text-on-surface'
                      : 'border-outline bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  <span className="font-mono text-sm font-semibold">{item.res}</span>
                  <span className="text-xs">{item.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Optional Initial Media Upload */}
        <div className="rounded-xl border border-outline bg-surface p-6">
          <div className="mb-3">
            <h2 className="font-headline text-title-md text-on-surface">
              Import Initial Media (Optional)
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Upload real MP4, MOV, WebM, WAV, or MP3 files to probe metadata, thumbnails, and audio waveforms.
            </p>
          </div>
          <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-outline hover:border-primary bg-surface-container-low cursor-pointer transition-colors">
            <span className="material-symbols-outlined text-[28px] text-primary mb-2">upload_file</span>
            <span className="font-label text-label-md text-on-surface">
              {queuedFiles.length > 0
                ? `${queuedFiles.length} file(s) ready to upload`
                : 'Choose MP4, MOV, WebM, WAV, or MP3 files'}
            </span>
            <span className="text-body-sm text-on-surface-variant mt-1">
              You can also import media inside the Video Editor anytime
            </span>
            <input
              type="file"
              multiple
              accept="video/*,audio/*,image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {queuedFiles.length > 0 && (
            <div className="mt-3 flex flex-col gap-1.5">
              {queuedFiles.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="px-3 py-2 rounded-lg bg-surface-container-low border border-outline flex items-center justify-between text-xs"
                >
                  <span className="font-label text-on-surface truncate">{f.name}</span>
                  <button
                    type="button"
                    onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-on-surface-variant hover:text-error font-mono"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          {uploadProgress && (
            <div className="mt-3 p-3 rounded-lg border border-primary/40 bg-primary-container/20">
              <div className="flex justify-between font-mono text-xs mb-1.5">
                <span className="text-on-surface truncate">Uploading {uploadProgress.fileName}</span>
                <span className="text-primary">{uploadProgress.percent}%</span>
              </div>
              <div className="h-1.5 rounded bg-surface-container-low overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-150"
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="px-4 py-2.5 rounded-lg border border-outline bg-surface font-label text-label-md text-on-surface"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-lg bg-secondary text-on-secondary font-label text-label-md font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Initializing Project...' : 'Create Blank Project →'}
          </button>
        </div>
      </form>
    </AppShell>
  );
};
