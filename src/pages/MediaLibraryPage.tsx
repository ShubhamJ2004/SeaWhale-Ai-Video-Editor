import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useStudio } from '../context/StudioContext';
import type { MediaAsset } from '../types/seawhale';

export const MediaLibraryPage: React.FC = () => {
  const {
    activeProject,
    mediaAssets,
    uploadProgress,
    uploadMediaFiles,
    renameMediaAsset,
    getMediaClipUsageCount,
    deleteMediaAsset,
    addClipFromMedia,
    navigate,
  } = useStudio();

  const [tab, setTab] = useState<'all' | MediaAsset['kind']>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [editingName, setEditingName] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return mediaAssets.filter(
      (m) =>
        (tab === 'all' || m.kind === tab) &&
        (!q || m.name.toLowerCase().includes(q) || m.codec.toLowerCase().includes(q))
    );
  }, [mediaAssets, tab, search]);

  const selected = mediaAssets.find((m) => m.id === selectedId) || filtered[0] || mediaAssets[0] || null;
  const confirmDeleteTarget = confirmDeleteId ? mediaAssets.find((m) => m.id === confirmDeleteId) || null : null;
  const deleteUsageCount = confirmDeleteId ? getMediaClipUsageCount(confirmDeleteId) : 0;

  const handleIngest = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added = await uploadMediaFiles(files);
    if (added.length > 0) {
      setSelectedId(added[0].id);
    }
    e.target.value = '';
  };

  return (
    <AppShell
      title="Media Library"
      breadcrumbs={[activeProject.name, 'Media Library']}
      actions={
        <div className="flex items-center gap-2">
          <label className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90">
            <span className="material-symbols-outlined text-[16px]">upload</span>
            <span>Import Media</span>
            <input
              type="file"
              multiple
              accept="video/*,audio/*,image/*"
              onChange={handleIngest}
              className="hidden"
            />
          </label>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-4">
        {uploadProgress && (
          <div className="p-3.5 rounded-xl border border-primary/50 bg-primary-container/25">
            <div className="flex items-center justify-between font-mono text-xs mb-1.5">
              <span className="text-on-surface">
                Uploading &amp; probing {uploadProgress.fileName}...
              </span>
              <span className="text-primary font-semibold">{uploadProgress.percent}%</span>
            </div>
            <div className="h-2 rounded bg-surface-container-low overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-150"
                style={{ width: `${uploadProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Asset Browser */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="p-3.5 rounded-xl border border-outline bg-surface flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {([
                  { id: 'all', label: `All (${mediaAssets.length})` },
                  { id: 'video', label: 'Videos' },
                  { id: 'audio', label: 'Audio' },
                  { id: 'image', label: 'Images' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-3 py-1 rounded-lg font-label text-label-sm border ${
                      tab === t.id
                        ? 'bg-primary-container text-on-primary-container border-primary/50'
                        : 'bg-surface-container-low text-on-surface-variant border-outline hover:text-on-surface'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search filename or codec..."
                className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline text-body-sm text-on-surface w-full sm:w-56 focus:outline-none focus:border-primary"
              />
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-outline bg-surface p-12 text-center flex flex-col items-center gap-3">
                <span className="material-symbols-outlined text-[40px] text-primary">perm_media</span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  {mediaAssets.length === 0 ? 'Project Media Library is Empty' : 'No Matching Assets'}
                </h2>
                <p className="text-body-sm text-on-surface-variant max-w-md">
                  {mediaAssets.length === 0
                    ? 'Import MP4, MOV, WebM, WAV, or MP3 files to generate real thumbnails, metadata, and waveforms.'
                    : 'Clear your search filter or switch tabs to see imported project media.'}
                </p>
                <label className="mt-2 px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold cursor-pointer hover:opacity-90 inline-flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">upload_file</span>
                  <span>Import Video or Audio Files</span>
                  <input
                    type="file"
                    multiple
                    accept="video/*,audio/*,image/*"
                    onChange={handleIngest}
                    className="hidden"
                  />
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {filtered.map((asset) => {
                  const isSelected = selected?.id === asset.id;
                  const usageCount = getMediaClipUsageCount(asset.id);
                  return (
                    <div
                      key={asset.id}
                      onClick={() => {
                        setSelectedId(asset.id);
                        setEditingName(null);
                      }}
                      className={`rounded-xl border overflow-hidden text-left transition-colors cursor-pointer flex flex-col ${
                        isSelected
                          ? 'border-primary bg-surface-container'
                          : 'border-outline bg-surface hover:border-primary/60'
                      }`}
                    >
                      <div className="aspect-video bg-studio-bg relative">
                        <ImageWithFallback
                          src={asset.thumbnail}
                          alt={asset.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-studio-bg/90 font-mono text-[9px] uppercase text-primary">
                          {asset.kind}
                        </span>
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-studio-bg/90 font-mono text-[10px] text-on-surface">
                          {asset.duration}
                        </span>
                        {usageCount > 0 && (
                          <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-primary text-on-primary font-mono text-[9px] font-semibold">
                            {usageCount} on timeline
                          </span>
                        )}
                      </div>
                      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <p className="font-label text-label-md text-on-surface truncate">{asset.name}</p>
                          <p className="font-mono text-[10px] text-on-surface-variant mt-0.5">
                            {asset.resolution} • {asset.size}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline/60">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addClipFromMedia(asset);
                              navigate('/editor');
                            }}
                            className="font-label text-[11px] text-primary hover:underline"
                          >
                            + Add to Timeline
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(asset.id);
                            }}
                            className="text-on-surface-variant hover:text-error p-1"
                            title="Delete media"
                          >
                            <span className="material-symbols-outlined text-[15px]">delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Asset Details & Preview Drawer */}
          <aside className="lg:col-span-4 rounded-xl border border-outline bg-surface p-5 h-fit flex flex-col gap-4">
            {!selected ? (
              <div className="py-10 text-center text-body-sm text-on-surface-variant">
                Select an imported video, audio, or image asset to inspect real metadata and preview playback.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-primary uppercase">Asset Details</span>
                  <span className="font-mono text-[11px] text-on-surface-variant">{selected.addedAt}</span>
                </div>

                <div className="aspect-video rounded-lg overflow-hidden border border-outline bg-studio-bg flex items-center justify-center">
                  {selected.localUrl && selected.kind === 'video' ? (
                    <video
                      key={selected.localUrl}
                      src={selected.localUrl}
                      controls
                      className="w-full h-full object-contain"
                    />
                  ) : selected.localUrl && selected.kind === 'audio' ? (
                    <div className="w-full h-full p-4 flex flex-col items-center justify-center gap-3">
                      <span className="material-symbols-outlined text-[32px] text-warning">graphic_eq</span>
                      <audio key={selected.localUrl} src={selected.localUrl} controls className="w-full" />
                    </div>
                  ) : (
                    <ImageWithFallback
                      src={selected.thumbnail}
                      alt={selected.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                {/* Rename Asset */}
                {editingName !== null ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await renameMediaAsset(selected.id, editingName);
                      setEditingName(null);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      autoFocus
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-primary text-body-sm text-on-surface focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary font-label text-xs font-semibold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingName(null)}
                      className="px-2 py-1.5 rounded-lg border border-outline text-xs text-on-surface-variant"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-headline text-title-md text-on-surface break-all">{selected.name}</h2>
                    <button
                      type="button"
                      onClick={() => setEditingName(selected.name)}
                      className="px-2 py-1 rounded border border-outline bg-surface-container-low hover:border-primary font-label text-[11px] text-on-surface shrink-0"
                    >
                      Rename
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-body-sm">
                  {[
                    { k: 'Duration', v: selected.duration },
                    { k: 'Resolution', v: selected.resolution },
                    { k: 'Codec', v: selected.codec },
                    { k: 'Frame Rate', v: selected.fps },
                    { k: 'File Size', v: selected.size },
                    { k: 'Audio Track', v: selected.hasAudio ? 'Detected' : 'None' },
                  ].map((row) => (
                    <div key={row.k} className="p-2.5 rounded-lg bg-surface-container-low border border-outline">
                      <span className="text-[11px] text-on-surface-variant block">{row.k}</span>
                      <span className="font-mono text-xs text-on-surface">{row.v}</span>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      addClipFromMedia(selected);
                      navigate('/editor');
                    }}
                    className="flex-1 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold hover:opacity-90"
                  >
                    Add to Timeline &amp; Open Editor →
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selected.id)}
                    className="px-3 py-2.5 rounded-lg border border-error/50 text-error hover:bg-error-container/40 font-label text-label-sm"
                    title="Delete asset"
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      </div>

      {/* Delete Media Confirmation Modal */}
      {confirmDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-studio-bg/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-outline bg-surface p-6 shadow-2xl">
            <h2 className="font-headline text-title-lg text-on-surface">
              Delete "{confirmDeleteTarget.name}"?
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-2">
              {deleteUsageCount > 0
                ? `Warning: This media is currently used by ${deleteUsageCount} clip(s) on your timeline. Deleting it will permanently remove those timeline clips to prevent broken media references.`
                : 'This permanently removes the imported media file from the project library.'}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-outline bg-surface-container-low font-label text-label-md text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMediaAsset(confirmDeleteTarget.id, true);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-primary font-label text-label-md font-semibold"
              >
                {deleteUsageCount > 0 ? 'Delete Media & Clips' : 'Delete Media'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
