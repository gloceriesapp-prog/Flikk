'use strict';
// IDs use existing document/section/item identities; selection rules and artwork
// are intentionally never translated or reconstructed from translated labels.
function homeContentSources(records) {
  const result = [];
  for (const row of records) {
    const doc = row.content;
    if (!doc || !Array.isArray(doc.sections)) continue;
    const add = (id, source) => result.push({ id, source });
    add(`${row.tabKey}:tab`, { title: doc.tabTitle ?? '' });
    if (doc.freshTabs)
      for (const [choice, title] of Object.entries(doc.freshTabs))
        add(`${row.tabKey}:fresh:${choice}`, { title });
    for (const section of doc.sections) {
      const id = `${row.tabKey}:section:${section.id}`;
      add(id, {
        title: section.title ?? '',
        subtitle: section.subtitle ?? '',
        buttonText: section.buttonLabel ?? '',
      });
      for (const item of section.items ?? [])
        add(`${id}:item:${item.id}`, {
          title: item.title ?? '',
          description: item.description ?? '',
          origin: item.origin ?? '',
        });
    }
  }
  return result;
}
function localizeHomeContent(records, resolve) {
  return records.map((row) => ({
    ...row,
    content: {
      ...row.content,
      tabTitle: resolve(`${row.tabKey}:tab`, 'title', row.content.tabTitle),
      ...(row.content.freshTabs
        ? {
            freshTabs: Object.fromEntries(
              Object.entries(row.content.freshTabs).map(([choice, title]) => [
                choice,
                resolve(`${row.tabKey}:fresh:${choice}`, 'title', title),
              ]),
            ),
          }
        : {}),
      sections: row.content.sections.map((section) => {
        const id = `${row.tabKey}:section:${section.id}`;
        return {
          ...section,
          title: resolve(id, 'title', section.title),
          subtitle: resolve(id, 'subtitle', section.subtitle),
          buttonLabel: resolve(id, 'buttonText', section.buttonLabel),
          items: section.items.map((item) => ({
            ...item,
            title: resolve(`${id}:item:${item.id}`, 'title', item.title),
            description: resolve(`${id}:item:${item.id}`, 'description', item.description),
            origin: resolve(`${id}:item:${item.id}`, 'origin', item.origin),
          })),
        };
      }),
    },
  }));
}
module.exports = { homeContentSources, localizeHomeContent };
