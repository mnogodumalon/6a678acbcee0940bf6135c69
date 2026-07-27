import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Einreichung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { DashboardSkeleton, DashboardError } from '@/components/DashboardStates';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { useClock, gruss, undoToast } from '@/lib/polish';
import {
  useRecordOverlayStack,
  RecordOverlay,
  RecordOverlayHost,
  RecordHeader,
  RecordAttachments,
} from '@/components/widgets/RecordView';
import { MediaThumbnail, inferMediaKind } from '@/components/widgets/MediaViewer';
import { EinreichungDetails } from '@/components/details/EinreichungDetails';
import { EinreichungDialog } from '@/components/dialogs/EinreichungDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import type { EinreichungDialogDefaults } from '@/components/dialogs/EinreichungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { IconPlus, IconTrash, IconUpload, IconFile } from '@tabler/icons-react';

export default function DashboardOverview() {
  const clock = useClock();
  const {
    einreichung,
    loading, error, fetchAll,
  } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Einreichung | null>(null);
  const [editDefaults, setEditDefaults] = useState<EinreichungDialogDefaults | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Einreichung | null>(null);

  const overlay = useRecordOverlayStack<{ type: 'einreichung'; record: Einreichung }>();

  const sorted = useMemo(
    () => [...einreichung].sort((a, b) => (b.createdat ?? '').localeCompare(a.createdat ?? '')),
    [einreichung]
  );

  const withFile = useMemo(() => sorted.filter(r => r.fields.datei), [sorted]);
  const withoutFile = useMemo(() => sorted.filter(r => !r.fields.datei), [sorted]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const openCreate = () => {
    setEditRecord(null);
    setEditDefaults(undefined);
    setDialogOpen(true);
  };

  const openEdit = (r: Einreichung) => {
    setEditRecord(r);
    setEditDefaults({ name: r.fields.name, datei: r.fields.datei });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const snapshot = deleteTarget;
    setDeleteTarget(null);
    await LivingAppsService.deleteEinreichungEntry(snapshot.record_id);
    undoToast('Einreichung gelöscht', async () => {
      await LivingAppsService.createEinreichungEntry({
        name: snapshot.fields.name,
        datei: snapshot.fields.datei,
      });
      fetchAll();
    });
    fetchAll();
  };

  const topRecord = overlay.top;

  return (
    <div className="space-y-6">
      {/* Seitenkopf */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-muted-foreground mt-1">
            {sorted.length === 0
              ? 'Noch keine Dateien hochgeladen — lade deine erste Datei hoch.'
              : sorted.length === 1
              ? `1 Einreichung — ${withFile.length === 1 ? 'mit Dateianhang' : 'ohne Datei'}.`
              : `${sorted.length} Einreichungen — ${withFile.length} mit Datei, ${withoutFile.length} ohne.`}
          </p>
        </div>
        <Button onClick={openCreate} className="shrink-0">
          <IconPlus size={16} className="shrink-0 mr-1" />
          Neu hochladen
        </Button>
      </div>

      <DashboardGrid
        variant="wide"
        kpis={
          <StatStrip>
            <StatStripItem
              title="Einreichungen"
              value={sorted.length}
              icon={<IconFile size={16} />}
            />
            <StatStripItem
              title="Mit Datei"
              value={withFile.length}
              icon={<IconUpload size={16} />}
              tone={withFile.length > 0 ? 'success' : 'default'}
            />
            <StatStripItem
              title="Ohne Datei"
              value={withoutFile.length}
              tone={withoutFile.length > 0 ? 'warning' : 'default'}
            />
          </StatStrip>
        }
        primary={
          sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
              <IconUpload size={48} className="text-muted-foreground" stroke={1.5} />
              <div>
                <p className="font-medium text-foreground">Noch keine Einreichungen</p>
                <p className="text-sm text-muted-foreground mt-1">Lade deine erste Datei hoch, um loszulegen.</p>
              </div>
              <Button onClick={openCreate}>
                <IconPlus size={16} className="mr-1" />
                Erste Einreichung erstellen
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {sorted.map(r => (
                <div
                  key={r.record_id}
                  className="group rounded-xl border border-border bg-card overflow-hidden cursor-pointer hover:border-primary/50 hover:shadow-md transition-all"
                  onClick={() => overlay.replace({ type: 'einreichung', record: r })}
                >
                  {r.fields.datei ? (
                    <div className="aspect-square bg-muted overflow-hidden">
                      <img
                        src={r.fields.datei}
                        alt={r.fields.name ?? 'Datei'}
                        className="w-full h-full object-cover"
                        onError={e => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  ) : (
                    <div className="aspect-square bg-muted flex items-center justify-center">
                      <IconFile size={40} className="text-muted-foreground" stroke={1.5} />
                    </div>
                  )}
                  <div className="p-2">
                    <p className="text-sm font-medium truncate">{r.fields.name ?? '—'}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(r.createdat)}</p>
                  </div>
                  <div className="flex gap-1 p-2 pt-0">
                    <button
                      className="text-xs text-muted-foreground hover:text-destructive transition-colors px-1"
                      onClick={e => { e.stopPropagation(); setDeleteTarget(r); }}
                      aria-label="Löschen"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        }
        aside={
          <WorkList
            title="Zuletzt eingereicht"
            items={sorted.slice(0, 8).map(r => ({
              id: r.record_id,
              title: r.fields.name ?? '(kein Name)',
              secondLine: (
                <>
                  <span className="text-muted-foreground">{formatDate(r.createdat)}</span>
                  {r.fields.datei && (
                    <span className="ml-2 text-success text-xs font-medium">· Mit Datei</span>
                  )}
                </>
              ),
              action: {
                label: 'Bearbeiten',
                onClick: () => openEdit(r),
              },
            }))}
            onItemClick={id => {
              const r = einreichung.find(e => e.record_id === id);
              if (r) overlay.replace({ type: 'einreichung', record: r });
            }}
            empty={{
              text: 'Noch keine Einreichungen vorhanden.',
              action: { label: 'Neue Einreichung', onClick: openCreate },
            }}
          />
        }
      />

      {/* Detail-Overlay */}
      <RecordOverlayHost
        overlay={overlay}
        render={top => (
          <>
            <RecordHeader
              title={top.record.fields.name ?? '(kein Name)'}
              subtitle={formatDate(top.record.createdat)}
              media={
                top.record.fields.datei
                  ? <MediaThumbnail
                      src={top.record.fields.datei}
                      kind={inferMediaKind(top.record.fields.datei)}
                      fit="contain"
                      className="max-h-64 w-full rounded-lg"
                    />
                  : undefined
              }
            />
            <EinreichungDetails record={top.record} />
          </>
        )}
        footer={top => ({
          label: 'Bearbeiten',
          onClick: () => openEdit(top.record),
        })}
      />

      {/* Create/Edit Dialog */}
      <EinreichungDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateEinreichungEntry(editRecord.record_id, fields);
            undoToast('Einreichung aktualisiert');
          } else {
            await LivingAppsService.createEinreichungEntry(fields);
            undoToast('Einreichung erstellt');
          }
          fetchAll();
        }}
        defaultValues={editDefaults}
        recordId={editRecord?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Einreichung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Einreichung']}
      />

      {/* Löschen-Bestätigung */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Einreichung löschen"
        description={`"${deleteTarget?.fields.name ?? 'Dieser Eintrag'}" wird unwiderruflich gelöscht.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
