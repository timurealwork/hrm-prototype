import {
  Button,
  Card,
  Color,
  Size,
  Text,
  TextVariant,
  Type,
} from "@games-alabuga/ui-kit";

type ProjectCardProps = {
  title: string;
  subtitle?: string;
  onOpen: () => void;
};

export function ProjectCard({ title, subtitle, onOpen }: ProjectCardProps) {
  return (
    <Card size={Size.Sm}>
      <Card.Header>
        <Card.HeaderText>
          <Card.Title as="h3">{title}</Card.Title>
          {subtitle && <Card.Subtitle>{subtitle}</Card.Subtitle>}
        </Card.HeaderText>
        <Card.Actions>
          <Button
            size={Size.Sm}
            color={Color.Secondary}
            type={Type.Flat}
            onClick={onOpen}
          >
            Открыть
          </Button>
        </Card.Actions>
      </Card.Header>
      <Card.Content>
        <Text variant={TextVariant.B2}>Задачи и материалы проекта</Text>
      </Card.Content>
      <Card.Footer>
        <Text variant={TextVariant.B2}>Рабочий проект</Text>
      </Card.Footer>
    </Card>
  );
}
