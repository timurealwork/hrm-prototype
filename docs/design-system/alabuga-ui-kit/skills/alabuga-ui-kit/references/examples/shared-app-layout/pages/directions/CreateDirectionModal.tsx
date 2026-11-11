import { useId, useState } from "react";
import type { FormEvent } from "react";
import {
  Button,
  Input,
  Modal,
  Select,
  Size,
  TextArea,
  Type,
} from "@games-alabuga/ui-kit";
import { directionCategories } from "./directions.model";
import type { DirectionCategory, DirectionDraft } from "./directions.model";

type CreateDirectionModalProps = {
  initialCategory: DirectionCategory;
  onCreate: (draft: DirectionDraft) => void;
  onClose: () => void;
};

// Mounted only while creating; cancelling and reopening starts a fresh draft.
export function CreateDirectionModal({
  initialCategory,
  onCreate,
  onClose,
}: CreateDirectionModalProps) {
  const formId = useId();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [titleError, setTitleError] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setTitleError(true);
      return;
    }
    onCreate({
      title: title.trim(),
      description: description.trim(),
      category,
    });
  }

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Создать направление"
      size={Size.Sm}
      bottomSlot={
        <>
          <Button size={Size.Sm} type={Type.Ghost} onClick={onClose}>
            Отмена
          </Button>
          <Button size={Size.Sm} htmlType="submit" form={formId}>
            Создать
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={submit}
        style={{ display: "flex", flexDirection: "column", gap: 16 }}
      >
        <Input
          label="Название"
          aria-label="Название"
          required
          autoFocus
          value={title}
          error={titleError}
          hintError="Введите название"
          onChange={(event) => {
            setTitle(event.target.value);
            setTitleError(false);
          }}
        />
        <TextArea
          label="Описание"
          aria-label="Описание"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <Select<DirectionCategory>
          label="Категория"
          value={category}
          options={[...directionCategories]}
          onValueChange={(value) => {
            if (value !== null) setCategory(value);
          }}
        />
      </form>
    </Modal>
  );
}
