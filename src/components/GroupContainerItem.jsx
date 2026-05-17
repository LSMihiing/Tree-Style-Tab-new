import { useRef, useEffect, useState, memo, useCallback, useMemo } from 'react';
import { Dropdown } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import { t } from '../util/i18n';

const getUrlInitial = (url) => {
    if (!url) return 'S';
    try {
        const hostname = new URL(url).hostname;
        if (!hostname) return 'S';
        return hostname.replace(/^www\./, '').charAt(0).toUpperCase();
    } catch { return 'S'; }
};

const GroupFavicon = memo(({ favIconUrl, url }) => {
    const [failed, setFailed] = useState(false);
    if (!favIconUrl || failed) {
        return <span className="group-favicon-dot">{getUrlInitial(url)}</span>;
    }
    return <img className="group-favicon" src={favIconUrl} alt="" onError={() => setFailed(true)} />;
});
GroupFavicon.displayName = 'GroupFavicon';

const GROUP_COLORS = {
    grey:   '#5f6368',
    blue:   '#1a73e8',
    red:    '#d93025',
    yellow: '#f9ab00',
    green:  '#188038',
    pink:   '#d01884',
    purple: '#a142f4',
    cyan:   '#007b83',
    orange: '#fa903e',
};

const GROUP_COLOR_NAMES = Object.keys(GROUP_COLORS);

/**
 * Group Container Item - renders a tab group header with its children.
 * Double-click to enter inline edit mode for title and color.
 */
const GroupContainerItem = memo(({
    node,
    groupInfo,
    isCollapsed,
    onToggleCollapse,
    onGroupUpdate,
    onGroupEditingChange,
    onUngroup,
    onCloseGroupTabs,
    children,
}) => {
    const [editing, setEditing] = useState(false);
    const [editTitle, setEditTitle] = useState(groupInfo.title || '');
    const [editColor, setEditColor] = useState(groupInfo.color || 'grey');
    const inputRef = useRef(null);
    const editorRef = useRef(null);

    const activeColor = GROUP_COLORS[editing ? editColor : groupInfo.color] || GROUP_COLORS.grey;
    const tabId = node.tab.id;

    // Collect favicons from all descendant tabs for collapsed preview (max 8)
    const MAX_COLLAPSED_ICONS = 8;
    const collapsedIcons = useMemo(() => {
        if (!isCollapsed) return [];
        const icons = [];
        const collect = (n) => {
            if (icons.length >= MAX_COLLAPSED_ICONS) return;
            if (n.tab && !n.isGroupNode?.()) {
                icons.push({ id: n.tab.id, favIconUrl: n.tab.favIconUrl, url: n.tab.url });
            }
            if (n.children) n.children.forEach(collect);
        };
        if (node.children) node.children.forEach(collect);
        return icons;
    }, [isCollapsed, node]);
    const hiddenIconCount = useMemo(() => {
        if (!isCollapsed) return 0;
        let total = 0;
        const count = (n) => {
            if (n.tab && !n.isGroupNode?.()) total++;
            if (n.children) n.children.forEach(count);
        };
        if (node.children) node.children.forEach(count);
        return Math.max(0, total - MAX_COLLAPSED_ICONS);
    }, [isCollapsed, node]);

    const commitEdit = useCallback(() => {
        setEditing(false);
        onGroupEditingChange?.(false);
        const titleChanged = editTitle !== (groupInfo.title || '');
        const colorChanged = editColor !== (groupInfo.color || 'grey');
        if (titleChanged || colorChanged) {
            onGroupUpdate?.(groupInfo.id, {
                ...(titleChanged ? { title: editTitle } : {}),
                ...(colorChanged ? { color: editColor } : {}),
            });
        }
    }, [editTitle, editColor, groupInfo, onGroupUpdate, onGroupEditingChange]);

    const cancelEdit = useCallback(() => {
        setEditing(false);
        onGroupEditingChange?.(false);
        setEditTitle(groupInfo.title || '');
        setEditColor(groupInfo.color || 'grey');
    }, [groupInfo, onGroupEditingChange]);

    const clickTimerRef = useRef(null);

    const enterEdit = useCallback((e) => {
        e.stopPropagation();
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
        setEditTitle(groupInfo.title || '');
        setEditColor(groupInfo.color || 'grey');
        setEditing(true);
        onGroupEditingChange?.(true);
    }, [groupInfo, onGroupEditingChange]);

    const handleClick = useCallback((e) => {
        if (editing) return;
        if (e.detail === 2) {
            enterEdit(e);
        } else {
            clearTimeout(clickTimerRef.current);
            clickTimerRef.current = setTimeout(() => {
                clickTimerRef.current = null;
                onToggleCollapse?.(tabId);
            }, 200);
        }
    }, [onToggleCollapse, tabId, editing, groupInfo]);

    const handleChevronClick = useCallback((e) => {
        e.stopPropagation();
        onToggleCollapse?.(tabId);
    }, [onToggleCollapse, tabId]);

    useEffect(() => {
        if (editing && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, [editing]);

    // Click-outside to confirm
    useEffect(() => {
        if (!editing) return;
        const handleClickOutside = (e) => {
            if (editorRef.current && !editorRef.current.contains(e.target)) {
                commitEdit();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [editing, commitEdit]);

    const handleKeyDown = useCallback((e) => {
        if (e.key === 'Enter') {
            commitEdit();
        } else if (e.key === 'Escape') {
            cancelEdit();
        }
    }, [commitEdit, cancelEdit]);

    const groupStyle = useMemo(() => ({
        borderLeftColor: activeColor,
    }), [activeColor]);

    const dotStyle = useMemo(() => ({
        backgroundColor: activeColor,
    }), [activeColor]);

    const childrenStyle = useMemo(() => ({
        borderLeftColor: activeColor,
    }), [activeColor]);

    const contextMenuItems = useMemo(() => {
        if (!onUngroup && !onCloseGroupTabs) return null;
        const items = [];
        if (onUngroup) {
            items.push({
                key: 'ungroup',
                label: t('ungroup') || '取消组合',
            });
        }
        if (onCloseGroupTabs) {
            items.push({ type: 'divider' });
            items.push({
                key: 'closeGroupTabs',
                label: t('closeGroupTabs') || '关闭该组所有标签页',
                danger: true,
            });
        }
        return items.length > 0 ? items : null;
    }, [onUngroup, onCloseGroupTabs]);

    const handleContextMenuClick = useCallback(({ key, domEvent }) => {
        domEvent.stopPropagation();
        if (key === 'ungroup') {
            onUngroup(groupInfo.id);
        } else if (key === 'closeGroupTabs') {
            onCloseGroupTabs(groupInfo.id);
        }
    }, [onUngroup, onCloseGroupTabs, groupInfo.id]);

    let content = (
            <div
                className={`group-container${isCollapsed ? ' collapsed' : ''}${editing ? ' editing' : ''}`}
                style={groupStyle}
                onClick={handleClick}
            >
                {editing ? (
                    <div className="group-editor" ref={editorRef} onClick={e => e.stopPropagation()} onDoubleClick={e => {
                        if (e.target !== inputRef.current) {
                            e.stopPropagation();
                            commitEdit();
                        }
                    }}>
                        <div className="group-editor-row">
                            <span className="group-dot" style={dotStyle} />
                            <input
                                ref={inputRef}
                                className="group-title-input"
                                value={editTitle}
                                onChange={e => setEditTitle(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={t('groupNamePlaceholder')}
                            />
                        </div>
                        <div className="group-color-picker">
                            {GROUP_COLOR_NAMES.map(name => (
                                <span
                                    key={name}
                                    className={`group-color-dot${editColor === name ? ' active' : ''}`}
                                    style={{ backgroundColor: GROUP_COLORS[name] }}
                                    onClick={() => setEditColor(name)}
                                />
                            ))}
                        </div>
                    </div>
                ) : (
                    <>
                        <span className="group-dot" style={dotStyle} />
                        <span className="group-title">{groupInfo.title || t('unnamedGroup')}</span>
                        <span className="group-count">({groupInfo.tabCount})</span>
                        {isCollapsed && collapsedIcons.length > 0 && (
                            <span className="group-favicon-strip">
                                {collapsedIcons.map(icon => (
                                    <GroupFavicon key={icon.id} favIconUrl={icon.favIconUrl} url={icon.url} />
                                ))}
                                {hiddenIconCount > 0 && (
                                    <span className="group-favicon-more">+{hiddenIconCount}</span>
                                )}
                            </span>
                        )}
                        <EditOutlined className="group-edit-icon" onClick={enterEdit} />
                        <span className={`group-chevron${isCollapsed ? ' collapsed' : ''}`} onClick={handleChevronClick}>
                            {isCollapsed ? '›' : '‹'}
                        </span>
                    </>
                )}
            </div>
    );

    if (contextMenuItems) {
        content = (
            <Dropdown
                menu={{ items: contextMenuItems, onClick: handleContextMenuClick }}
                trigger={['contextMenu']}
            >
                {content}
            </Dropdown>
        );
    }

    return (
        <div className="fake-li group-container-li">
            {content}
            {!isCollapsed && children && (
                <div className="group-children" style={childrenStyle}>
                    {children}
                </div>
            )}
        </div>
    );
});

GroupContainerItem.displayName = 'GroupContainerItem';

export default GroupContainerItem;
