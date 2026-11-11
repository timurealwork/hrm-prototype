import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Funnel, Plus } from "lucide-react";
import {
  Button,
  ListItem,
  Color,
  SearchAutocomplete,
  Popover,
  Size,
  StartBlock,
  Tab,
  Text,
  TextVariant,
  TextWeight,
  Type,
} from "@games-alabuga/ui-kit";
import { CreateDirectionModal } from "./CreateDirectionModal";
import { DirectionCard } from "./DirectionCard";
import { DirectionDetailsModal } from "./DirectionDetailsModal";
import { directionCategories, filterDirections } from "./directions.model";
import type {
  Direction,
  DirectionCategory,
  DirectionDraft,
} from "./directions.model";

type DirectionsPageProps = { initialDirections: readonly Direction[] };

export function DirectionsPage({ initialDirections }: DirectionsPageProps) {
  const [directions, setDirections] = useState(() => [...initialDirections]);
  const [category, setCategory] = useState<DirectionCategory>("ux-ui");
  const [search, setSearch] = useState("");
  const [onlyWithDetail, setOnlyWithDetail] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selectedDirection, setSelectedDirection] = useState<Direction | null>(
    null
  );
  const tabsRef = useRef<HTMLDivElement>(null);
  const tabsId = useId();
  const visibleDirections = filterDirections(
    directions,
    category,
    search,
    onlyWithDetail
  );

  function resetFilters() {
    setSearch("");
    setOnlyWithDetail(false);
  }

  function createDirection(draft: DirectionDraft) {
    const direction: Direction = { ...draft, id: crypto.randomUUID() };
    setDirections((current) => [...current, direction]);
    setCategory(draft.category);
    resetFilters();
    setCreating(false);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = directionCategories.findIndex(
      ({ value }) => value === category
    );
    const last = directionCategories.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = (index + 1) % directionCategories.length;
        break;
      case "ArrowLeft":
        next = (index + last) % directionCategories.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    setCategory(directionCategories[next].value);
    tabsRef.current
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [next]?.focus();
  }

  return (
    <>
      <StartBlock size={Size.Sm} sticky stickyOffset={0}>
        <StartBlock.Header>
          <Text as="h1" variant={TextVariant.H1} weight={TextWeight.Bold}>
            Направления
          </Text>
        </StartBlock.Header>
        <StartBlock.Toolbar>
          <StartBlock.Search>
            <SearchAutocomplete
              placeholder="Поиск"
              aria-label="Поиск направлений"
              value={search}
              onValueChange={setSearch}
              suffix={
                <span role="status" aria-label="Найдено / всего">
                  {visibleDirections.length}/{directions.length}
                </span>
              }
            />
          </StartBlock.Search>
          <StartBlock.Actions>
            <Popover>
              <Popover.Trigger>
                <Button
                  size={Size.Sm}
                  type={Type.Flat}
                  color={Color.Secondary}
                  iconOnly={Funnel}
                  aria-label="Фильтры направлений"
                />
              </Popover.Trigger>
              <Popover.Content align="end">
                <Popover.Surface>
                  <ListItem
                    title="Только с вложенным блоком"
                    checkbox
                    selected={onlyWithDetail}
                    onClick={() => setOnlyWithDetail((current) => !current)}
                  />
                </Popover.Surface>
              </Popover.Content>
            </Popover>
            <Button
              size={Size.Sm}
              color={Color.Brand}
              iconOnly={Plus}
              aria-label="Создать направление"
              onClick={() => setCreating(true)}
            />
          </StartBlock.Actions>
        </StartBlock.Toolbar>
        <StartBlock.Tabs
          ref={tabsRef}
          role="tablist"
          aria-label="Категории направлений"
          onKeyDown={handleTabKeyDown}
        >
          {directionCategories.map(({ value, label }) => (
            <Tab
              key={value}
              size={Size.Sm}
              role="tab"
              id={`${tabsId}-${value}`}
              aria-controls={`${tabsId}-panel`}
              selected={category === value}
              tabIndex={category === value ? 0 : -1}
              onClick={() => setCategory(value)}
            >
              {label}
            </Tab>
          ))}
        </StartBlock.Tabs>
      </StartBlock>
      <div
        role="tabpanel"
        id={`${tabsId}-panel`}
        aria-labelledby={`${tabsId}-${category}`}
        tabIndex={0}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          paddingTop: 8,
        }}
      >
        {visibleDirections.map((direction) => (
          <DirectionCard
            key={direction.id}
            direction={direction}
            onOpen={setSelectedDirection}
          />
        ))}
        {visibleDirections.length === 0 && (
          <>
            <Text role="status">Направления не найдены</Text>
            <Button size={Size.Sm} type={Type.Ghost} onClick={resetFilters}>
              Сбросить фильтры
            </Button>
          </>
        )}
      </div>
      {creating && (
        <CreateDirectionModal
          initialCategory={category}
          onCreate={createDirection}
          onClose={() => setCreating(false)}
        />
      )}
      <DirectionDetailsModal
        direction={selectedDirection}
        onClose={() => setSelectedDirection(null)}
      />
    </>
  );
}
