import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import {
  Button,
  Card,
  CardVariant,
  Color,
  ListItem,
  Popover,
  Size,
  Type,
} from "@games-alabuga/ui-kit";
import type { Direction } from "./directions.model";

type DirectionCardProps = {
  direction: Direction;
  onOpen: (direction: Direction) => void;
};

export function DirectionCard({ direction, onOpen }: DirectionCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function openDetails() {
    setMenuOpen(false);
    onOpen(direction);
  }

  return (
    <Card size={Size.Sm}>
      <Card.Header>
        <Card.HeaderText>
          <Card.Title as="h2">{direction.title}</Card.Title>
          {direction.description && (
            <Card.Subtitle>{direction.description}</Card.Subtitle>
          )}
        </Card.HeaderText>
        <Card.Actions>
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <Popover.Trigger>
              <Button
                size={Size.Xs}
                color={Color.Secondary}
                type={Type.Flat}
                iconOnly={MoreHorizontal}
                aria-label={`Действия: ${direction.title}`}
              />
            </Popover.Trigger>
            <Popover.Content align="end">
              <Popover.Surface>
                <ListItem title="Открыть" onClick={openDetails} />
              </Popover.Surface>
            </Popover.Content>
          </Popover>
        </Card.Actions>
      </Card.Header>
      <Card.Content>
        <Button size={Size.Sm} color={Color.Brand} onClick={openDetails}>
          Открыть
        </Button>
      </Card.Content>
      {direction.detail && (
        <Card.Content>
          <Card size={Size.Xs} variant={CardVariant.Secondary}>
            <Card.Header>
              <Card.HeaderText>
                <Card.Title as="h3">{direction.detail.title}</Card.Title>
                <Card.Subtitle>{direction.detail.description}</Card.Subtitle>
              </Card.HeaderText>
            </Card.Header>
          </Card>
        </Card.Content>
      )}
    </Card>
  );
}
