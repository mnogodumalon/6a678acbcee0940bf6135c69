import type { Einreichung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';

export interface EinreichungDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Einreichung;
}

export function EinreichungDetails({
  record,
}: EinreichungDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Name" value={record.fields.name} format="text" />
        <RecordField label="Datei" className="md:col-span-2">
          {record.fields.datei ? (
            <MediaThumbnail src={record.fields.datei as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
      </RecordSection>

      <RecordAttachments appId={APP_IDS.EINREICHUNG} recordId={record.record_id} />
    </>
  );
}
