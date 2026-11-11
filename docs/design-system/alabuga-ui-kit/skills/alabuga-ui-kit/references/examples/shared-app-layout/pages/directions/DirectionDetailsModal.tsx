import { Modal, Size, Text } from "@games-alabuga/ui-kit";
import { directionCategories } from "./directions.model";
import type { Direction } from "./directions.model";

type DirectionDetailsModalProps = {
  direction: Direction | null;
  onClose: () => void;
};

export function DirectionDetailsModal({
  direction,
  onClose,
}: DirectionDetailsModalProps) {
  return (
    <Modal
      open={direction !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={direction?.title ?? "Просмотр направления"}
      size={Size.Sm}
    >
      {direction && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Text as="p">
            Категория:{" "}
            {
              directionCategories.find(
                ({ value }) => value === direction.category
              )?.label
            }
          </Text>
          {direction.description && <Text as="p">{direction.description}</Text>}
          {direction.detail && (
            <>
              <Text as="h3">{direction.detail.title}</Text>
              <Text as="p">{direction.detail.description}</Text>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
