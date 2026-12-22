/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
*/

export const RESOURCE_LOADING = 'GEONODE:RESOURCE_LOADING';
export const SET_RESOURCE = 'GEONODE:SET_RESOURCE';
export const RESOURCE_ERROR = 'GEONODE:RESOURCE_ERROR';
export const UPDATE_RESOURCE_PROPERTIES = 'GEONODE:UPDATE_RESOURCE_PROPERTIES';
export const SET_RESOURCE_TYPE = 'GEONODE:SET_RESOURCE_TYPE';
export const SET_NEW_RESOURCE = 'GEONODE:SET_NEW_RESOURCE';
export const SET_RESOURCE_ID = 'GEONODE:SET_RESOURCE_ID';
export const SET_RESOURCE_PERMISSIONS = 'GEONODE:SET_RESOURCE_PERMISSIONS';
export const EDIT_TITLE_RESOURCE = 'GEONODE:EDIT_TITLE_RESOURCE';
export const EDIT_ABSTRACT_RESOURCE = 'GEONODE:EDIT_ABSTRACT_RESOURCE';
export const EDIT_THUMBNAIL_RESOURCE = 'GEONODE:EDIT_THUMBNAIL_RESOURCE';
export const SET_FAVORITE_RESOURCE = 'GEONODE:SET_FAVORITE_RESOURCE';
export const SET_MAP_THUMBNAIL = 'GEONODE:SET_MAP_THUMBNAIL';
export const SET_SELECTED_DATASET_PERMISSIONS = "GEONODE:SET_SELECTED_DATASET_PERMISSIONS";
export const REQUEST_RESOURCE_CONFIG = 'GEONODE:REQUEST_RESOURCE_CONFIG';
export const REQUEST_NEW_RESOURCE_CONFIG = 'GEONODE:REQUEST_NEW_RESOURCE_CONFIG';
export const LOADING_RESOURCE_CONFIG = 'GEONODE:LOADING_RESOURCE_CONFIG';
export const RESET_RESOURCE_STATE = 'GEONODE:RESET_RESOURCE_STATE';
export const RESOURCE_CONFIG_ERROR = 'GEONODE:RESOURCE_CONFIG_ERROR';
export const SET_RESOURCE_COMPACT_PERMISSIONS = 'GEONODE:SET_RESOURCE_COMPACT_PERMISSIONS';
export const UPDATE_RESOURCE_COMPACT_PERMISSIONS = 'GEONODE:UPDATE_RESOURCE_COMPACT_PERMISSIONS';
export const RESET_GEO_LIMITS = 'GEONODE:RESET_GEO_LIMITS';
export const PROCESS_RESOURCES = 'GEONODE:PROCESS_RESOURCES';
export const SET_RESOURCE_THUMBNAIL = 'GEONODE_SET_RESOURCE_THUMBNAIL';
export const ENABLE_MAP_THUMBNAIL_VIEWER = 'GEONODE_ENABLE_MAP_THUMBNAIL_VIEWER';
export const DOWNLOAD_RESOURCE = 'GEONODE_DOWNLOAD_RESOURCE';
export const DOWNLOAD_COMPLETE = 'GEONODE_DOWNLOAD_COMPLETE';
export const UPDATE_SINGLE_RESOURCE = 'GEONODE_UPDATE_SINGLE_RESOURCE';
export const SET_RESOURCE_EXTENT = 'GEONODE_SET_RESOURCE_EXTENT';
export const UPDATE_RESOURCE_EXTENT = 'GEONODE_UPDATE_RESOURCE_EXTENT';
export const UPDATE_RESOURCE_EXTENT_LOADING = 'GEONODE_UPDATE_RESOURCE_EXTENT_LOADING';
export const SET_RESOURCE_PATH_PARAMETERS = 'GEONODE:SET_RESOURCE_PATH_PARAMETERS';
export const SET_MAP_VIEWER_LINKED_RESOURCE = 'GEONODE:SET_MAP_VIEWER_LINKED_RESOURCE';
export const MANAGE_LINKED_RESOURCE = 'GEONODE:MANAGE_LINKED_RESOURCE';
export const SET_DEFAULT_VIEWER_PLUGINS = 'GEONODE:SET_DEFAULT_VIEWER_PLUGINS';
export const SET_SELECTED_LAYER = 'GEONODE:SET_SELECTED_LAYER';
export const UPDATE_LAYER_DATASET = 'GEONODE:UPDATE_LAYER_DATASET';
export const SET_SELECTED_LAYER_DATASET = 'GEONODE:SET_SELECTED_LAYER_DATASET';
export const REQUEST_RESOURCE = 'GEONODE:REQUEST_RESOURCE';
export const SET_DATASET_EDIT_PERMISSIONS_ERROR = 'GEONODE:SET_DATASET_EDIT_PERMISSIONS_ERROR';
export const REQUEST_DATASET_TIMESERIES = 'GEONODE:REQUEST_DATASET_TIMESERIES';
export const SET_DATASET_TIMESERIES = 'GEONODE:SET_DATASET_TIMESERIES';
export const LOADING_DATASET_TIMESERIES = 'GEONODE:LOADING_DATASET_TIMESERIES';

/**
* Actions for GeoNode resource
* store information of the resource in use
* @module actions/gnresource
*/

/**
* Initialize loading state
*/
export function resourceLoading() {
    return {
        type: RESOURCE_LOADING
    };
}

/**
* Set the resource in the state
* @param {object} data resource data object
* @param {object} pending declare if the request is still pending
*/
export function setResource(data, pending) {
    return {
        type: SET_RESOURCE,
        data,
        pending
    };
}

/**
* Set the resource in the state
* @param {object} data resource data object
*/
export function updateResource(resource) {
    return {
        type: UPDATE_SINGLE_RESOURCE,
        data: resource
    };
}

/**
* edit the title resource in the state
* @param {string} title resource
*/
export function editTitleResource(title) {

    return {
        type: EDIT_TITLE_RESOURCE,
        title
    };
}

/**
* edit the abstract resource in the state
* @param {string} abstract resource
*/
export function editAbstractResource(abstract) {

    return {
        type: EDIT_ABSTRACT_RESOURCE,
        abstract
    };
}

/**
* edit the image resource in the state
* @param {string} image resource
*/

export function editThumbnailResource(thumbnailUrl, thumbnailChanged = 'false') {

    return {
        type: EDIT_THUMBNAIL_RESOURCE,
        thumbnailUrl,
        thumbnailChanged
    };
}

export function setResourceThumbnail() {

    return {
        type: SET_RESOURCE_THUMBNAIL
    };
}

/**
* Set the resource type in the state
* @param {object} resourceType resource type
*/
export function setResourceType(resourceType) {
    return {
        type: SET_RESOURCE_TYPE,
        resourceType
    };
}

/**
* Set error of resource request
* @param {object} error error data object
*/
export function resourceError(error) {
    return {
        type: RESOURCE_ERROR,
        error
    };
}

/**
* Update resource properties
* @param {object} properties resource properties to override
*/
export function updateResourceProperties(properties) {
    return {
        type: UPDATE_RESOURCE_PROPERTIES,
        properties
    };
}

/**
* Set the current resource as new
*/
export function setNewResource() {
    return {
        type: SET_NEW_RESOURCE
    };
}

/**
* Set resource id or primary key
* @param {number|string} id resource id or primary key
*/
export function setResourceId(id) {
    return {
        type: SET_RESOURCE_ID,
        id
    };
}

/**
* Set resource permissions
* @param {object} permissions permissions info
* @param {bool} permissions.canEdit can edit permission
* @param {bool} permissions.canView can view permission
*/
export function setResourcePermissions(permissions) {
    return {
        type: SET_RESOURCE_PERMISSIONS,
        permissions
    };
}

/**
* Set resource permissions
* @param {object} permissions permissions info
* @param {bool} permissions.canEdit can edit permission
* @param {bool} permissions.canView can view permission
*/

export function setSelectedDatasetPermissions(permissions) {
    return {
        type: SET_SELECTED_DATASET_PERMISSIONS,
        permissions
    };
}

/**
* Set the resource favorite field (trigger epic gnSaveFavoriteContent)
* @param {bool} favorite resource data field
*/
export function setFavoriteResource(favorite) {

    return {
        type: SET_FAVORITE_RESOURCE,
        favorite
    };
}

/**
* Enable or disable map thumbnail viewer
*/

export function enableMapThumbnailViewer(enabled) {
    return {
        type: ENABLE_MAP_THUMBNAIL_VIEWER,
        enabled
    };
}

/**
* Set map like thumbnail to map or layer (trigger epic gnSaveDirectContent)
*/

export function setMapThumbnail(bbox) {
    return {
        type: SET_MAP_THUMBNAIL,
        bbox: bbox
    };
}

export function requestResourceConfig(resourceType, pk, options) {
    return {
        type: REQUEST_RESOURCE_CONFIG,
        resourceType,
        pk,
        options
    };
}
export function requestNewResourceConfig(resourceType, options) {
    return {
        type: REQUEST_NEW_RESOURCE_CONFIG,
        resourceType,
        options
    };
}

export function loadingResourceConfig(loading) {
    return {
        type: LOADING_RESOURCE_CONFIG,
        loading
    };
}

export function resourceConfigError(message) {
    return {
        type: RESOURCE_CONFIG_ERROR,
        message
    };
}

export function resetResourceState() {
    return {
        type: RESET_RESOURCE_STATE
    };
}

export function setResourceCompactPermissions(compactPermissions) {
    return {
        type: SET_RESOURCE_COMPACT_PERMISSIONS,
        compactPermissions
    };
}

export function updateResourceCompactPermissions(compactPermissions) {
    return {
        type: UPDATE_RESOURCE_COMPACT_PERMISSIONS,
        compactPermissions
    };
}

export function resetGeoLimits() {
    return {
        type: RESET_GEO_LIMITS
    };
}

export function processResources(processType, resources, redirectTo) {
    return {
        type: PROCESS_RESOURCES,
        processType,
        resources,
        redirectTo
    };
}

export function downloadResource(resource) {
    return {
        type: DOWNLOAD_RESOURCE,
        resource
    };
}

export function downloadComplete(resource) {
    return {
        type: DOWNLOAD_COMPLETE,
        resource
    };
}

export function setResourceExtent(coords) {
    return {
        type: SET_RESOURCE_EXTENT,
        coords
    };
}

export function updateResourceExtent() {
    return {
        type: UPDATE_RESOURCE_EXTENT
    };
}

export function updateResourceExtentLoading(loading) {
    return {
        type: UPDATE_RESOURCE_EXTENT_LOADING,
        loading
    };
}

export function setResourcePathParameters(params) {
    return {
        type: SET_RESOURCE_PATH_PARAMETERS,
        params
    };
}

/**
 * Manage linked resource by process type
 */
export function manageLinkedResource(payload) {
    return {
        type: MANAGE_LINKED_RESOURCE,
        payload
    };
}

/**
 * Set map viewer linked resource
 */
export function setMapViewerLinkedResource(resource) {
    return {
        type: SET_MAP_VIEWER_LINKED_RESOURCE,
        resource
    };
}

/**
 * Set default viewer plugins
 */
export function setDefaultViewerPlugins(plugins) {
    return {
        type: SET_DEFAULT_VIEWER_PLUGINS,
        plugins
    };
}

/**
 * Set selected layer type is from dataset
 * @param {Object} layer selected
 */
export function setSelectedLayer(layer) {
    return {
        type: SET_SELECTED_LAYER,
        layer
    };
}

/**
 * Update layer dataset
 */
export function updateLayerDataset(layer) {
    return {
        type: UPDATE_LAYER_DATASET,
        layer
    };
}

/**
 * Get layer dataset
 */
export function setLayerDataset(layerId) {
    return {
        type: SET_SELECTED_LAYER_DATASET,
        layerId
    };
}

export function requestResource(resource) {
    return {
        type: REQUEST_RESOURCE,
        resource
    };
}

export function setDatasetEditPermissionsError(datasetEditPermissionError) {
    return {
        type: SET_DATASET_EDIT_PERMISSIONS_ERROR,
        datasetEditPermissionError
    };
}

export function requestDatasetTimeSeries(pk) {
    return {
        type: REQUEST_DATASET_TIMESERIES,
        pk
    };
}

export function setDatasetTimeSeries(timeseries, pk) {
    return {
        type: SET_DATASET_TIMESERIES,
        timeseries,
        pk
    };
}

export function loadingDatasetTimeSeries(loading) {
    return {
        type: LOADING_DATASET_TIMESERIES,
        loading
    };
}
