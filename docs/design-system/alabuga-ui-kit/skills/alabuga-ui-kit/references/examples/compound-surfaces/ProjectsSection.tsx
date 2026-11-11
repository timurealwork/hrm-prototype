import { useState } from "react";
import { Funnel, Plus } from "lucide-react";
import {
  Button,
  Color,
  SearchAutocomplete,
  Size,
  StartBlock,
  Tag,
  Text,
  TextVariant,
  TextWeight,
  Type,
} from "@games-alabuga/ui-kit";
import { ProjectCard } from "./ProjectCard";

type Project = { id: string; title: string; owner: string };
type ProjectsSectionProps = {
  projects: Project[];
  onCreate: () => void;
  onFilter: () => void;
  onOpen: (id: string) => void;
};

export function ProjectsSection({
  projects,
  onCreate,
  onFilter,
  onOpen,
}: ProjectsSectionProps) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const visibleProjects = projects.filter((project) =>
    project.title.toLocaleLowerCase().includes(query)
  );

  return (
    <>
      <StartBlock sticky>
        <StartBlock.Header>
          <Text as="h2" variant={TextVariant.H1} weight={TextWeight.Bold}>
            Проекты
          </Text>
        </StartBlock.Header>
        <StartBlock.Toolbar>
          <StartBlock.Search>
            <SearchAutocomplete
              placeholder="Поиск"
              aria-label="Поиск проектов"
              value={search}
              onValueChange={setSearch}
            />
          </StartBlock.Search>
          <StartBlock.Actions>
            <Button
              size={Size.Sm}
              type={Type.Flat}
              color={Color.Secondary}
              iconOnly={Funnel}
              aria-label="Фильтры"
              onClick={onFilter}
            />
            <Button
              size={Size.Sm}
              type={Type.Fill}
              color={Color.Brand}
              iconOnly={Plus}
              aria-label="Создать проект"
              onClick={onCreate}
            />
          </StartBlock.Actions>
        </StartBlock.Toolbar>
        <StartBlock.Tabs>
          <Tag size={Size.Sm}>{visibleProjects.length} проектов</Tag>
        </StartBlock.Tabs>
      </StartBlock>
      <div className="flex flex-col gap-4 pt-4">
        {visibleProjects.map((project) => (
          <ProjectCard
            key={project.id}
            title={project.title}
            subtitle={project.owner}
            onOpen={() => onOpen(project.id)}
          />
        ))}
        {visibleProjects.length === 0 && <Text>Проекты не найдены</Text>}
      </div>
    </>
  );
}
