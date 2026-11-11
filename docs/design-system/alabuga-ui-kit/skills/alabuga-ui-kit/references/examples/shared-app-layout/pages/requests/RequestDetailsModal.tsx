import { Modal, Size, Text } from "@games-alabuga/ui-kit";
import { statusLabels } from "./requests.model";
import type { RequestRow } from "./requests.model";

interface RequestDetailsModalProps {
  request: RequestRow | null;
  onClose: () => void;
}

export function RequestDetailsModal({
  request,
  onClose,
}: RequestDetailsModalProps) {
  return (
    <Modal
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={request ? `Заявка ${request.id}` : "Просмотр заявки"}
      size={Size.Sm}
    >
      {request && (
        <>
          <Text as="p">{request.title}</Text>
          <Text as="p">Статус: {statusLabels[request.status]}</Text>
        </>
      )}
    </Modal>
  );
}
