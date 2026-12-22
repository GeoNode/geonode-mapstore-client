/*
 * Copyright 2021, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { mapSelector } from '@mapstore/framework/selectors/map';
import { mapSaveSelector } from '@js/selectors/mapsave';
import { compareMapChanges } from '@mapstore/framework/utils/MapUtils';
import { currentStorySelector } from '@mapstore/framework/selectors/geostory';
import { originalDataSelector } from '@mapstore/framework/selectors/dashboard';
import { widgetsConfig } from '@mapstore/framework/selectors/widgets';
import { ResourceTypes, RESOURCE_PUBLISHING_PROPERTIES, RESOURCE_OPTIONS_PROPERTIES, resourceToLayerConfig, STYLE_SUPPORTED_LAYER_TYPES } from '@js/utils/ResourceUtils';
import {
    getCurrentResourceDeleteLoading,
    getCurrentResourceCopyLoading
} from '@js/selectors/resourceservice';
import omit from 'lodash/omit';
import isArray from 'lodash/isArray';
import isObject from 'lodash/isObject';
import isEqual from 'lodash/isEqual';
import pick from 'lodash/pick';
import isEmpty from 'lodash/isEmpty';
import get from 'lodash/get';
import omitBy from 'lodash/omitBy';
import isNil from 'lodash/isNil';
import { generateContextResource } from '@mapstore/framework/selectors/contextcreator';
import { layerSettingSelector, getSelectedLayer as getSelectedNode } from '@mapstore/framework/selectors/layers';
import { saveLayer } from '@mapstore/framework/utils/LayersUtils';
import { crsProjectionsConfigSelector } from '@mapstore/framework/plugins/CRSSelector/selectors/crsselector';

const RESOURCE_MANAGEMENT_PROPERTIES_KEYS = Object.keys({...RESOURCE_PUBLISHING_PROPERTIES, ...RESOURCE_OPTIONS_PROPERTIES});

/**
* @module selectors/resource
*/

export const getResourceId = (state) => {
    const resourceId = state?.gnresource?.id;
    const resourcePk = state?.gnresource?.data?.pk;
    return resourceId || resourcePk;
};

export const getResourcePerms = (state) => {
    return state?.gnresource?.data?.perms || [];
};

export const getResourceName = (state) => {
    return state?.gnresource?.data?.title || false;
};

export const getResourceDescription = (state) => {
    return state?.gnresource?.data?.abstract || false;
};

export const getResourceThumbnail = (state) => {
    return state?.gnresource?.data?.thumbnail_url || false;
};

export const updatingThumbnailResource = (state) => {
    return state?.gnresource?.data?.updatingThumbnail || false;
};

export const isThumbnailChanged = (state) => {
    return state?.gnresource?.data?.thumbnailChanged || false;
};

export const getViewedResourceType = (state) => {
    const viewedResourceType = state?.gnresource?.type || false;
    return viewedResourceType;
};

export const canEditResource = (state) => {
    const canEdit = state?.gnresource?.permissions?.canEdit;
    const perms = state?.gnresource?.data?.perms || [];
    return canEdit || perms.includes('change_resourcebase');
};

export const canViewResource = (state) => {
    const canView = state?.gnresource?.permissions?.canView;
    const perms = state?.gnresource?.data?.perms || [];
    return canView || perms.includes('view_resourcebase');
};

export const canAddResource = (state) => {
    return state?.security?.user?.perms?.includes("add_resource");
};

export const canAddRemoteResource = (state) => {
    return !!state?.security?.user?.perms?.includes("add_remote_resource");
};

export const isNewResource = (state) => {
    return !!state?.gnresource?.isNew;
};

export const getResourceData = (state) => {
    return state?.gnresource?.data;
};

// Returns the dataset persisted payload `{ layerSettings, mapConfig }` from
// `resource.data`. Source of truth for same-resource page transitions where
// `gnresource.data` has been stripped of its `data` field by SET_RESOURCE.
export const getMapLayerData = (state) => {
    return state?.gnresource?.mapLayerData ?? { layerSettings: {}, mapConfig: {} };
};

export const getLayerResourceData = (state) => {
    return state?.gnresource?.layerDataset;
};

export const getSelectedLayer = (state) => {
    return state?.gnresource?.selectedLayer;
};

export const getSelectedLayerDataset = (state) => {
    return state?.gnresource?.selectedLayerDataset;
};

export const isResourceDetail = (state) => {
    return get(state, 'gnresource.data["@ms-detail"]', false);
};

export const getCompactPermissions = (state) => {
    const compactPermissions = state?.gnresource?.compactPermissions || {};
    return compactPermissions;
};

export const getPermissionsPayload = (state) => {
    const compactPermissions = state?.gnresource?.compactPermissions;
    const isCompactPermissionsChanged = state?.gnresource?.isCompactPermissionsChanged;
    const geoLimits = state?.gnresource?.geoLimits;
    return {
        compactPermissions: (isCompactPermissionsChanged || geoLimits?.length > 0) && compactPermissions ? compactPermissions : null,
        geoLimits: geoLimits?.length > 0 ? geoLimits : null
    };
};

const inheritsPerms = (user = null, groups = []) => {
    return user && groups.some(group => user.groups.some(userGroup => userGroup === group.name) && group.permissions === 'manage') || false;
};

export const canEditPermissions = (state) => {
    const compactPermissions = getCompactPermissions(state);
    const users = compactPermissions.users || [];
    const groups = compactPermissions.groups || [];
    const organizations = compactPermissions.organizations || [];
    const user = state?.security?.user;
    const { permissions } = user && users.find(({ id }) => id === user.pk) || {};
    return ['owner', 'manage'].includes(permissions) || inheritsPerms(user, groups) || inheritsPerms(user, organizations);
};

export const canManageResourcePermissions = (state) => {
    const perms = getResourcePerms(state);
    return perms.includes('change_resourcebase_permissions');
};

export const getSelectedLayerPermissions = (state) => {
    const selectedLayerPermissions = state?.gnresource?.selectedLayerPermissions;
    return selectedLayerPermissions;
};

export const getResourceExtent = (state) => {
    return state?.gnresource?.data?.extent || {};
};

export const getDataPayload = (state, resourceType) => {
    const type = resourceType || state?.gnresource?.type;
    switch (type) {
    case ResourceTypes.MAP: {
        const isMapAvailable = !!mapSelector(state);
        return isMapAvailable ? mapSaveSelector(state) : null;
    }
    case ResourceTypes.GEOSTORY: {
        return currentStorySelector(state);
    }
    case ResourceTypes.DASHBOARD: {
        return widgetsConfig(state);
    }
    case ResourceTypes.VIEWER: {
        const { data } = generateContextResource(state) || {};
        const { mapConfig, ...mapViewerConfig } = data || {};
        return mapViewerConfig || {};
    }
    case ResourceTypes.DATASET: {
        let currentLayerSettings = layerSettingSelector(state)?.options ?? {};
        currentLayerSettings = omitBy(currentLayerSettings,
            (value, key) => key === "opacity" && value === 1); // skip default value
        const selectedLayer = getSelectedNode(state);
        const omitKeys = [
            // we need to omit id and bbox as they are generated any time when the dataset is converted to a layer from Geonode resource
            'id',
            'bbox',
            'dimensions',
            'extendedParams',
            'availableStyles',
            'infoFormats',
            ...(STYLE_SUPPORTED_LAYER_TYPES.includes(state?.gnresource?.subtype) ? ['style'] : [])
        ];
        const data = saveLayer(selectedLayer ?? {});
        const mapConfig = mapSaveSelector(state);
        const crsSelectorConfig = crsProjectionsConfigSelector(state);
        return {
            layerSettings: omit({
                ...data,
                ...currentLayerSettings,
                ...(selectedLayer && { fields: selectedLayer?.fields ?? {} })
            }, omitKeys),
            mapConfig: {
                map: pick(mapConfig?.map || {}, [
                    'projection',
                    'projections'
                ]),
                ...(!isEmpty(crsSelectorConfig) && { crsSelector: crsSelectorConfig })
            }
        };
    }
    default:
        return null;
    }
};

export const getExtentPayload = (state, resourceType) => {
    const type = resourceType || state?.gnresource?.type;
    if (![ResourceTypes.DATASET, ResourceTypes.MAP].includes(type)) {
        return getResourceExtent(state);
    }
    return null;
};

const compareObjects = (obj1, obj2) => {
    if (!isEmpty(obj1) && !isEmpty(obj2)) {
        return Object.keys(obj1).every((key) => {
            const val1 = obj1[key];
            const val2 = obj2?.[key];
            if (isNil(val2)) return true;
            if (typeof val1 === 'boolean') return val1 === (val2 ?? false);
            if (typeof val1 === 'number') return val1 === (val2 ?? 0);
            if (isEmpty(val1) && isEmpty(val2)) return true;
            return isEqual(obj2?.[key], obj1[key]);
        });
    }
    return false;
};

function removeProperty(value, paths) {
    if (isArray(value)) {
        return value.map(val => removeProperty(val, paths));
    }
    if (isObject(value)) {
        return Object.keys(omit(value, paths))
            .reduce((acc, key) => ({
                ...acc,
                [key]: removeProperty(value[key], paths)
            }), {});
    }
    return value;
}

function isMapCenterEqual(initialCenter = {}, currentCenter = {}) {
    const CENTER_EPS = 1e-12;
    return initialCenter.crs === currentCenter.crs && Math.abs(initialCenter.x - currentCenter.x) < CENTER_EPS && Math.abs(initialCenter.y - currentCenter.y) < CENTER_EPS;
}

export const getInitialDatasetResource = (state) => {
    const initialResource = state?.gnresource?.initialResource;
    return initialResource && initialResource.resource_type === ResourceTypes.DATASET ? initialResource : null;
};

export const getInitialDatasetLayer = (state) => {
    const initialResource = getInitialDatasetResource(state);
    return initialResource && resourceToLayerConfig(omit(initialResource, ['default_style']));
};

export const getInitialDatasetLayerStyle = (state) => {
    const initialResource = getInitialDatasetResource(state);
    return initialResource ? resourceToLayerConfig(initialResource)?.style : null;
};

export function isResourceDataEqual(state, initialData = {}, currentData = {}) {
    const resourceType = state?.gnresource?.type;
    if (isEmpty(initialData) || isEmpty(currentData)) {
        return true;
    }
    switch (resourceType) {
    case ResourceTypes.MAP: {
        return compareMapChanges(
            removeProperty(initialData, ['extraParams', 'getFeatureInfo', 'store', 'capability', 'extendedParams', 'availableStyles', 'center', 'zoom', 'bbox']),
            removeProperty(currentData, ['extraParams', 'getFeatureInfo', 'store', 'capability', 'extendedParams', 'availableStyles', 'center', 'zoom', 'bbox'])
        );
    }
    case ResourceTypes.GEOSTORY: {
        return isEqual(
            removeProperty(initialData, ['fontFamilies']),
            removeProperty(currentData, ['fontFamilies'])
        );
    }
    case ResourceTypes.DASHBOARD: {
        const initialWidgets = (initialData?.widgets || []);

        // check if the current dashboard was built after mapstore update
        // the mapstore submodule update introduces breaking changes which must be catered for
        // If the dashboard was created with the new features from mapstore, it supports multiple map widgets
        const supportsMultipleWidgets = initialWidgets.every((widget) => {
            if (widget.widgetType === 'map') {
                return !!widget.maps;
            }
            return true;
        });
        const isWidgetMapCenterChanged = !!(currentData?.widgets || [])
            .find((widget) => {
                if (widget.widgetType === 'map') {
                    const initialWidget = initialWidgets.find(({ id }) => id === widget.id);
                    const currentWidgets = [...widget.maps];
                    const allCentresEqual = supportsMultipleWidgets ? currentWidgets.every((mapWidget) => {
                        const relatedWidget = initialWidget?.maps?.find(w => w.mapId === mapWidget.mapId) || {};
                        return isMapCenterEqual(relatedWidget?.center, mapWidget?.center);
                    }) : isMapCenterEqual(initialWidget?.map?.center, currentWidgets[0].center);
                    return initialWidget ? !allCentresEqual : true;
                }
                return false;
            });
        const newCurrentData = supportsMultipleWidgets ? currentData : {
            ...currentData,
            widgets: currentData.widgets.map(widget => {
                if (!!widget.maps) {
                    const mapList = widget.maps;
                    delete widget.maps;
                    widget.map = mapList[0];
                }
                return widget;
            })
        };
        const initialListItemsToRemove = ['bbox', 'size', 'center', 'layouts'];
        const currentListItemsToRemove = !supportsMultipleWidgets ? ['bbox', 'size', 'center', 'layouts', 'mapId', 'dependenciesMap', 'selectedMapId'] : initialListItemsToRemove;
        return isEqual(
            removeProperty(initialData, initialListItemsToRemove),
            removeProperty(newCurrentData, currentListItemsToRemove)
        ) && !isWidgetMapCenterChanged;
    }
    case ResourceTypes.VIEWER: {
        return isEqual(
            removeProperty(initialData, ['mapConfig']),
            removeProperty(currentData, ['mapConfig'])
        );
    }
    case ResourceTypes.DATASET: {
        const selectedLayer = getSelectedNode(state);
        const selectedLayerInitial = getSelectedLayer(state);
        const initialLayerData = {
            ...selectedLayerInitial,
            ...initialData,
            // id, bbox, and dimensions are managed/generated separately and should not trigger dirty state
            ...(initialData?.layerSettings && { layerSettings: omit(initialData.layerSettings, ['id', 'bbox', 'dimensions']) })
        };
        const initialStyle = getInitialDatasetLayerStyle(state);

        const isSettingsEqual = compareObjects(omit(currentData, ['style', 'fields']),
            omit(initialLayerData, ['style', 'fields', 'extendedParams', 'pk', '_v_', 'isDataset', 'perms']));
        const isStyleEqual = isEmpty(initialStyle) || isEmpty(selectedLayer?.style) ? true
            // string comparison is preferred to avoid issues with different key in style, in some case contains empty properties
            : initialStyle?.metadata?.styleJSON === selectedLayer?.style?.metadata?.styleJSON;

        const isAttributesEqual = isEmpty(selectedLayer) ? true
            : !isEmpty(initialLayerData) && isEqual(
                isEmpty(initialLayerData?.fields) ? {} : initialLayerData?.fields,
                isEmpty(selectedLayer?.fields) ? {} : selectedLayer?.fields
            );
        return isSettingsEqual && isAttributesEqual && isStyleEqual;
    }
    default:
        return true;
    }
}

export const isNewResourcePk = (state) => {
    return state?.gnresource?.params?.pk === "new";
};

export const isNewMapDirty = (state) => {
    const mapConfigRawData = state?.mapConfigRawData;
    if (!mapConfigRawData) {
        return false;
    }
    const currentMapData = mapSaveSelector(state);
    return !compareMapChanges(mapConfigRawData, currentMapData);
};

export const isNewDashboardDirty = (state) => {
    const currentData = getDataPayload(state, ResourceTypes.DASHBOARD);
    const widgets = currentData?.widgets || [];
    const layouts = currentData?.layouts || [];
    return widgets.length > 0 ||
    layouts.length > 1 ||
    (layouts.length === 1 &&
        (layouts[0].name !== "Main view" || layouts[0].color !== null) // Default layout name is "Main view"
    );
};

export const isNewGeoStoryDirty = (state) => {
    const currentData = getDataPayload(state, ResourceTypes.GEOSTORY);
    if (!currentData) return false;

    const defaultConfig = currentStorySelector(state)?.defaultGeoStoryConfig ?? {};
    return (
        currentData.sections?.length > 1 || // More than the default title section
        currentData.sections?.[0]?.contents?.[0]?.html?.trim() || // Title section has content
        currentData.sections?.[0]?.title !== defaultConfig.sections?.[0]?.title || // Title changed from default
        currentData.resources?.length > 0 || // Has resources
        !isEqual( // Settings changed from default
            omitBy(currentData.settings || {}, isNil),
            omitBy(defaultConfig.settings || {}, isNil)
        )
    );
};

const isNewResourceDirty = (state) => {
    const resourceType = state?.gnresource?.type;

    switch (resourceType) {
    case ResourceTypes.MAP:
        return isNewMapDirty(state);
    case ResourceTypes.VIEWER:
        return true;
    case ResourceTypes.DASHBOARD:
        return isNewDashboardDirty(state);
    case ResourceTypes.GEOSTORY:
        return isNewGeoStoryDirty(state);
    default:
        return false;
    }
};

export const getResourceDirtyState = (state) => {
    if (isNewResourcePk(state)) {
        return isNewResourceDirty(state);
    }

    const canEdit = canEditPermissions(state);
    const isDeleting = getCurrentResourceDeleteLoading(state);
    const isCopying = getCurrentResourceCopyLoading(state);
    if (!canEdit || isDeleting || isCopying) {
        return null;
    }
    const resourceType = state?.gnresource?.type;
    let metadataKeys = ['title', 'abstract', 'data', 'extent', 'group', ...RESOURCE_MANAGEMENT_PROPERTIES_KEYS];
    if (resourceType === ResourceTypes.DATASET) {
        metadataKeys = metadataKeys.concat('timeseries');
    }
    let { data: initialData = {}, ...resource } = pick(state?.gnresource?.initialResource || {}, metadataKeys);
    if (isResourceDetail(state)) initialData = {}; // detail page allows only metadata editing. Data is not editable.
    const { compactPermissions, geoLimits } = getPermissionsPayload(state);
    const currentData = JSON.parse(JSON.stringify(getDataPayload(state) || {})); // JSON stringify is needed to remove undefined values
    // omitting data on thumbnail
    const thumbnailData = ['thumbnail_url', 'thumbnailChanged', 'updatingThumbnail'];
    const newMetadata = omit(state?.gnresource?.data, thumbnailData) || {};
    const newResource = pick(newMetadata, metadataKeys);
    const isDataChanged = !isResourceDataEqual(state, initialData, currentData);
    const isMetadataChanged = !!(!isEmpty(newResource) && !isEmpty(resource) && !isEqual(newResource, resource));

    return (!!compactPermissions || !!geoLimits || isDataChanged || isMetadataChanged)
        ? {
            compactPermissions,
            geoLimits,
            resource: isMetadataChanged ? newMetadata : undefined,
            data: isDataChanged ? currentData : undefined,
            resourceType,
            pk: newMetadata.pk
        }
        : null;
};

/**
 * Get geonode resources from within a Geostory
 * @param {Object} state App state
 * @returns {Array} Array of geonode resources
 */
export const getGeoNodeResourceDataFromGeoStory = (state) => get(currentStorySelector(state), 'resources', [])
    .filter(res => res?.data?.sourceId === 'geonode')
    .reduce((acc, resource) => {
        if (['image', 'video'].includes(resource.type) && resource.id) {
            return { ...acc, documents: [...acc.documents, resource.id] };
        }
        if (resource.type === 'map' && resource.id) {
            return { ...acc, maps: [...acc.maps, resource.id] };
        }
        return acc;
    }, { maps: [], documents: [] });

export const getGeoNodeResourceFromDashboard = (state) => get(originalDataSelector(state), 'widgets', [])
    .reduce((acc, { maps, ...widget }) => {
        if (maps && widget.widgetType === 'map') {
            return {
                ...acc,
                maps: [
                    ...acc.maps,
                    ...maps
                        .filter((map) => !!map?.extraParams?.pk)
                        .map((map) => map.extraParams.pk)
                ]
            };
        }
        if (widget.widgetType === 'map' && widget.map?.extraParams?.pk) {
            return {
                ...acc,
                maps: [ ...acc.maps, widget.map?.extraParams?.pk ]
            };
        }
        return acc;
    }, { maps: [] });


export const defaultViewerPluginsSelector = (state) => {
    return state?.gnresource?.defaultViewerPlugins ?? [];
};

export const getResourceLoading = (state) => state?.gnresource?.loading;
