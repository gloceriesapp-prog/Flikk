// The package's root entry embeds every icon in one 6 MB module. Its public
// per-icon exports are equivalent, and let Metro include only used artwork.
module.exports = function directIcons({ types: t }) {
  return {
    name: 'customer-direct-hugeicons',
    visitor: {
      ImportDeclaration(path) {
        if (path.node.source.value !== '@hugeicons/core-free-icons' || path.node.importKind === 'type') return;
        const imports = path.node.specifiers.filter(specifier => specifier.importKind !== 'type').map(specifier => {
          if (!t.isImportSpecifier(specifier) || !t.isIdentifier(specifier.imported))
            throw path.buildCodeFrameError('Import individual named Hugeicons so unused artwork is not bundled.');
          const name = specifier.imported.name;
          return t.importDeclaration([t.importDefaultSpecifier(specifier.local)], t.stringLiteral(`@hugeicons/core-free-icons/${name}`));
        });
        path.replaceWithMultiple(imports);
      },
    },
  };
};
