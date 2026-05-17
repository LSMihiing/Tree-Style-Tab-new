import { memo, useCallback } from 'react';
import { DraggableTabItem, SearchItem } from './DraggableTabItem';
import GroupContainerItem from './GroupContainerItem';

/**
 * Renders tree nodes recursively
 */
const TreeNodeRenderer = memo(({
    node,
    keyword,
    selectedTabId,
    onContainerClick,
    onClosedButtonClick,
    onTabDrop,
    onTabItemSelected,
    collapsedTabs,
    onToggleCollapse,
    onGroupUpdate,
    onGroupEditingChange,
    isTopLevel = true,
    panelMode = 'popup',
    onCloseTab,
    onMarkTab,
    tabMarks,
    onTabDragOut,
    onNewGroup,
    onUngroup,
    onCloseGroupTabs,
    onUpdateNote,
    tabNotes,
}) => {
    const isCollapsed = node.isGroupNode()
        ? collapsedTabs?.has(node.tab.id)
        : collapsedTabs?.has(node.tab.id);
    const hasChildren = node?.children?.length > 0;

    const renderChildren = useCallback((parentNode) => {
        if (!parentNode?.children?.length) return null;
        
        return parentNode.children.map((child) => (
            <TreeNodeRenderer
                key={child.tab.id}
                node={child}
                keyword={keyword}
                selectedTabId={selectedTabId}
                onContainerClick={onContainerClick}
                onClosedButtonClick={onClosedButtonClick}
                onTabDrop={onTabDrop}
                onTabItemSelected={onTabItemSelected}
                collapsedTabs={collapsedTabs}
                onToggleCollapse={onToggleCollapse}
                onGroupUpdate={onGroupUpdate}
                onGroupEditingChange={onGroupEditingChange}
                isTopLevel={false}
                panelMode={panelMode}
                onCloseTab={onCloseTab}
                onMarkTab={onMarkTab}
                tabMarks={tabMarks}
                onTabDragOut={onTabDragOut}
                onNewGroup={onNewGroup}
                onUngroup={onUngroup}
                onCloseGroupTabs={onCloseGroupTabs}
                onUpdateNote={onUpdateNote}
                tabNotes={tabNotes}
            />
        ));
    }, [keyword, selectedTabId, onContainerClick, onClosedButtonClick, onTabDrop, onTabItemSelected, collapsedTabs, onToggleCollapse, onGroupUpdate, onGroupEditingChange, panelMode, onCloseTab, onMarkTab, tabMarks, onTabDragOut, onNewGroup, onUngroup, onCloseGroupTabs, onUpdateNote, tabNotes]);

    // Group container node
    if (node.isGroupNode()) {
        return (
            <GroupContainerItem
                node={node}
                groupInfo={node.groupInfo}
                isCollapsed={isCollapsed}
                onToggleCollapse={onToggleCollapse}
                onGroupUpdate={onGroupUpdate}
                onGroupEditingChange={onGroupEditingChange}
                onUngroup={onUngroup}
                onCloseGroupTabs={onCloseGroupTabs}
            >
                {!isCollapsed && renderChildren(node)}
            </GroupContainerItem>
        );
    }

    // Use SearchItem for Google search results
    if (node.tab.isGoogleSearch) {
        return (
            <SearchItem
                node={node}
                tab={node.tab}
                keyword={keyword}
                selectedTabId={selectedTabId}
                onContainerClick={onContainerClick}
                onTabItemSelected={onTabItemSelected}
            >
                {renderChildren(node)}
            </SearchItem>
        );
    }

    // Use DraggableTabItem for regular tabs
    return (
        <DraggableTabItem
            node={node}
            tab={node.tab}
            keyword={keyword}
            selectedTabId={selectedTabId}
            onContainerClick={onContainerClick}
            onClosedButtonClick={onClosedButtonClick}
            onTabDrop={onTabDrop}
            onTabItemSelected={onTabItemSelected}
            isCollapsed={isCollapsed}
            hasChildren={hasChildren}
            onToggleCollapse={onToggleCollapse}
            isTopLevel={isTopLevel}
            panelMode={panelMode}
            onCloseTab={onCloseTab}
            onMarkTab={onMarkTab}
            tabMarks={tabMarks}
            onTabDragOut={onTabDragOut}
            onNewGroup={onNewGroup}
            onUngroup={onUngroup}
            onUpdateNote={onUpdateNote}
            tabNotes={tabNotes}
        >
            {!isCollapsed && renderChildren(node)}
        </DraggableTabItem>
    );
});

TreeNodeRenderer.displayName = 'TreeNodeRenderer';

/**
 * TabTreeView - Renders the tree structure of tabs
 */
function TabTreeView({
    rootNode,
    keyword,
    selectedTabId,
    onContainerClick,
    onClosedButtonClick,
    onTabDrop,
    onTabItemSelected,
    collapsedTabs,
    onToggleCollapse,
    onGroupUpdate,
    onGroupEditingChange,
    panelMode = 'popup',
    onCloseTab,
    onMarkTab,
    tabMarks,
    onTabDragOut,
    onNewGroup,
    onUngroup,
    onCloseGroupTabs,
    onUpdateNote,
    tabNotes,
}) {
    if (!rootNode?.children?.length) {
        return <div className="tabTreeView" />;
    }

    return (
        <div className="tabTreeView">
            {rootNode.children.map((child) => (
                <TreeNodeRenderer
                    key={child.tab.id}
                    node={child}
                    keyword={keyword}
                    selectedTabId={selectedTabId}
                    onContainerClick={onContainerClick}
                    onClosedButtonClick={onClosedButtonClick}
                    onTabDrop={onTabDrop}
                    onTabItemSelected={onTabItemSelected}
                    collapsedTabs={collapsedTabs}
                    onToggleCollapse={onToggleCollapse}
                    onGroupUpdate={onGroupUpdate}
                    onGroupEditingChange={onGroupEditingChange}
                    panelMode={panelMode}
                    onCloseTab={onCloseTab}
                    onMarkTab={onMarkTab}
                    tabMarks={tabMarks}
                    onTabDragOut={onTabDragOut}
                    onNewGroup={onNewGroup}
                    onUngroup={onUngroup}
                    onCloseGroupTabs={onCloseGroupTabs}
                    onUpdateNote={onUpdateNote}
                    tabNotes={tabNotes}
                />
            ))}
        </div>
    );
}

export default memo(TabTreeView);
