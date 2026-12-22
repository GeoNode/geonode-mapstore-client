/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import axios from '@mapstore/framework/libs/ajax';
import { Observable } from 'rxjs';
import get from 'lodash/get';
import castArray from 'lodash/castArray';
import omit from 'lodash/omit';
import isEmpty from 'lodash/isEmpty';
import isEqual from 'lodash/isEqual';

import { mapInfoSelector } from '@mapstore/framework/selectors/map';
import { userSelector } from '@mapstore/framework/selectors/security';
import {
    error as errorNotification,
    success as successNotification,
    warning as warningNotification
} from '@mapstore/framework/actions/notifications';
import {
    SAVE_CONTENT,
    saveSuccess,
    saveError,
    savingResource,
    SAVE_DIRECT_CONTENT,
    clearSave,
    saveContent
} from '@js/actions/gnsave';
import {
    setResource,
    SET_MAP_THUMBNAIL,
    resetGeoLimits,
    setResourceCompactPermissions,
    updateResourceProperties,
    loadingResourceConfig,
    enableMapThumbnailViewer,
    updateResource,
    manageLinkedResource,
    setSelectedLayer,
    setResourcePathParameters
} from '@js/actions/gnresource';
import {
    getResourceByPk,
    updateDataset,
    createGeoApp,
    updateGeoApp,
    createMap,
    updateMap,
    updateDocument,
    setMapThumbnail,
    updateCompactPermissionsByPk,
    getResourceByUuid,
    updateDatasetTimeSeries,
    updateResource as updateResourceAPI
} from '@js/api/geonode/v2';
import { parseDevHostname } from '@js/utils/APIUtils';
import { v4 as uuid } from 'uuid';
import {
    getResourceName,
    getResourceDescription,
    getPermissionsPayload,
    getResourceData,
    getResourceId,
    getDataPayload,
    getCompactPermissions,
    getExtentPayload,
    getInitialDatasetLayerStyle
} from '@js/selectors/resource';

import {
    updateGeoLimits,
    deleteGeoLimits
} from '@js/api/geonode/security';
import {
    STOP_ASYNC_PROCESS,
    startAsyncProcess,
    updateAsyncProcess
} from '@js/actions/resourceservice';
import {
    ResourceTypes,
    cleanCompactPermissions,
    toGeoNodeMapConfig,
    RESOURCE_PUBLISHING_PROPERTIES,
    RESOURCE_OPTIONS_PROPERTIES,
    getDimensions,
    isDefaultDatasetSubtype,
    STYLE_SUPPORTED_LAYER_TYPES
} from '@js/utils/ResourceUtils';
import {
    ProcessTypes,
    ProcessStatus
} from '@js/utils/ResourceServiceUtils';
import { updateNode, updateSettingsParams } from '@mapstore/framework/actions/layers';
import { setControlProperty } from '@mapstore/framework/actions/controls';
import { layersSelector, getSelectedLayer as getSelectedNode } from '@mapstore/framework/selectors/layers';
import { styleServiceSelector, getUpdatedLayer, selectedStyleSelector } from '@mapstore/framework/selectors/styleeditor';
import LayersAPI from '@mapstore/framework/api/geoserver/Layers';
import { wrapStartStop } from '@mapstore/framework/observables/epics';

const RESOURCE_MANAGEMENT_PROPERTIES_KEYS = Object.keys({...RESOURCE_PUBLISHING_PROPERTIES, ...RESOURCE_OPTIONS_PROPERTIES});

function parseMapBody(body) {
    const geoNodeMap = toGeoNodeMapConfig(body.data);
    return {
        ...body,
        ...geoNodeMap
    };
}

/**
 * Check if the selected layer can persist its default style through GeoServer REST.
 * @param {object} layer Selected layer configuration.
 * @param {string} subtype Resource subtype.
 * @returns {boolean} True when the layer supports GeoServer default-style updates.
 */
const isGeoServerStyleUpdateAllowed = (layer = {}, subtype) => {
    return STYLE_SUPPORTED_LAYER_TYPES.includes(subtype) && !!layer?.name;
};

const setDefaultStyle = (state, id) => {
    const layer = getUpdatedLayer(state);
    const styleName = selectedStyleSelector(state);
    const currentResource = getResourceData(state);
    let availableStyles = [];
    if (!isEmpty(layer.availableStyles)) {
        const defaultStyle = layer.availableStyles.filter(({ name }) => styleName === name);
        const filteredStyles = layer.availableStyles.filter(({ name }) => styleName !== name);
        availableStyles =  [...defaultStyle, ...filteredStyles];
    }
    const {style: currentStyleName} = getSelectedNode(state) ?? {};
    const initialStyleName = getInitialDatasetLayerStyle(state);
    const layers = layersSelector(state);

    if (
        id
        && !isEmpty(layers)
        && initialStyleName
        && currentStyleName !== initialStyleName
        && isGeoServerStyleUpdateAllowed(layer, currentResource?.subtype)
    ) {
        const { baseUrl = '' } = styleServiceSelector(state);
        return {
            request: () => LayersAPI.updateDefaultStyle({
                baseUrl,
                layerName: layer.name,
                styleName
            }),
            actions: [updateSettingsParams({ availableStyles }, true), setSelectedLayer(layer)]
        };
    }
    return {request: () => Promise.resolve(), actions: []};
};

const SaveAPI = {
    [ResourceTypes.MAP]: (state, id, body) => {
        return id
            ? updateMap(id, { ...parseMapBody(body), id })
            : createMap(parseMapBody(body));
    },
    [ResourceTypes.GEOSTORY]: (state, id, body) => {
        const user = userSelector(state);
        return id
            ? updateGeoApp(id, body)
            : createGeoApp({
                'name': body.title + ' ' + uuid(),
                'owner': user.name,
                'resource_type': ResourceTypes.GEOSTORY,
                ...body
            });
    },
    [ResourceTypes.DASHBOARD]: (state, id, body) => {
        const user = userSelector(state);
        return id
            ? updateGeoApp(id, body)
            : createGeoApp({
                'name': body.title + ' ' + uuid(),
                'owner': user.name,
                'resource_type': ResourceTypes.DASHBOARD,
                ...body
            });
    },
    [ResourceTypes.DOCUMENT]: (state, id, body) => {
        return id ? updateDocument(id, body) : false;
    },
    [ResourceTypes.DATASET]: (state, id, body) => {
        const currentResource = getResourceData(state);
        const initialTimeseries = state?.gnresource?.initialResource?.timeseries;
        const timeseries = currentResource?.timeseries;
        // update timeseries when the dataset supports time and the user modified the form
        const shouldUpdateTimeSeries = !!(timeseries?.supports_time && !isEqual(timeseries, initialTimeseries));
        const selectedLayer = layersSelector(state)?.find((l) => l.pk === currentResource?.pk);
        // preserve layer dimensions when timeseries is undefined or unsupported
        const dimensions = timeseries?.supports_time
            ? (timeseries.enabled ? getDimensions(currentResource) : [])
            : (selectedLayer?.dimensions ?? state?.gnresource?.mapLayerData?.layerSettings?.dimensions ?? []);
        const updatedBody = (body?.data || shouldUpdateTimeSeries)
            ? {
                ...body,
                data: {
                    ...body?.data,
                    layerSettings: {
                        ...body?.data?.layerSettings,
                        dimensions
                    }
                }
            }
            : body;
        const { request, actions } = setDefaultStyle(state, id); // set default style, if modified
        return request().then(() => {
            const patchResource = !isDefaultDatasetSubtype(currentResource?.subtype) ? updateResourceAPI : updateDataset;
            return (id
                // perform dataset and timeseries updates sequentially so dataset update takes precedence
                ? patchResource(id, updatedBody).then((resource) => {
                    if (!shouldUpdateTimeSeries) {
                        return { resource };
                    }
                    return updateDatasetTimeSeries(id, omit(timeseries, 'supports_time'))
                        .then(() => ({ resource }))
                        .catch((timeSeriesError) => ({ resource, timeSeriesError }));
                })
                : Promise.resolve({ resource: undefined }))
                .then(({ resource: _resource, timeSeriesError }) => {
                    let resource = omit(_resource, 'default_style');
                    if (timeSeriesError) {
                        return { isTimeSeriesError: true, resource, actions, error: timeSeriesError };
                    }
                    if (shouldUpdateTimeSeries) {
                        const layerId = selectedLayer?.id;
                        // actions to be dispacted are added to response array
                        return [
                            resource,
                            ...(layerId ? [updateNode(layerId, 'layers', { dimensions: get(resource, 'data.layerSettings.dimensions', []) })] : []),
                            ...actions
                        ];
                    }
                    return [resource, ...actions];
                });
        });
    },
    [ResourceTypes.VIEWER]: (state, id, body) => {
        const user = userSelector(state);
        return id
            ? updateGeoApp(id, body)
            : createGeoApp({
                'name': body.title + ' ' + uuid(),
                'owner': user.name,
                'resource_type': ResourceTypes.VIEWER,
                'advertised': false,
                ...body
            });
    }
};

export const gnSaveContent = (action$, store) =>
    action$.ofType(SAVE_CONTENT)
        .switchMap((action) => {
            const state = store.getState();
            const currentResource = getResourceData(state);
            const contentType = state.gnresource?.type || currentResource?.resource_type;
            const data = !currentResource?.['@ms-detail'] ? getDataPayload(state, contentType) : null;
            const extent = getExtentPayload(state, contentType);
            const body = {
                'title': action.metadata.name,
                ...([...RESOURCE_MANAGEMENT_PROPERTIES_KEYS, 'group'].reduce((acc, key) => {
                    if (currentResource?.[key] !== undefined) {
                        const value = typeof currentResource[key] === 'boolean' ? !!currentResource[key] : currentResource[key];
                        acc[key] = value;
                    }
                    return acc;
                }, {})),
                ...(action.metadata.description && { 'abstract': action.metadata.description }),
                ...(data && { 'data': JSON.parse(JSON.stringify(data)) }),
                ...(extent && { extent })
            };
            const { compactPermissions } = getPermissionsPayload(state);
            const initialTimeseries = state?.gnresource?.initialResource?.timeseries;
            return Observable.defer(() => SaveAPI[contentType](state, action.id, body, action.reload))
                .switchMap((response) => {
                    const isTimeSeriesError = !!response?.isTimeSeriesError;
                    let [resource, ...actions] = isTimeSeriesError
                        ? [response.resource, ...(response.actions || [])]
                        : castArray(response);
                    if (action.reload) {
                        if (contentType === ResourceTypes.VIEWER) {
                            const sourcepk = get(state, 'router.location.pathname', '').split('/').pop();
                            return Observable.of(manageLinkedResource({resourceType: contentType, source: sourcepk, target: resource.pk, processType: ProcessTypes.LINK_RESOURCE}));
                        }
                        return Observable.concat(
                            Observable.of(
                                setResourcePathParameters({pk: resource?.pk}),
                                setControlProperty(ProcessTypes.COPY_RESOURCE, 'value', undefined)
                            ),
                            Observable.defer(() => {
                                window.location.href = parseDevHostname(resource?.detail_url);
                                window.location.reload();
                                return Observable.empty();
                            })
                        );
                    }
                    const selectedLayer = getSelectedNode(state);
                    const currentStyle = selectedLayer?.availableStyles?.find(({ name }) => selectedLayer?.style?.includes(name));
                    // adding default style upon saving resource for correct style comparison
                    const defaultStyle =  currentStyle ? { sld_title: currentStyle.title, name: selectedLayer?.style } : null;
                    resource = {...resource, default_style: defaultStyle};
                    const tsError = response?.error;
                    const getNotification = () => {
                        if (isTimeSeriesError) {
                            return errorNotification({
                                title: 'gnviewer.timeSeriesSetting.saveErrorTitle',
                                message: tsError?.data?.message || tsError?.data?.detail || tsError?.message || 'gnviewer.timeSeriesSetting.saveErrorMessage'
                            });
                        }
                        return action.showNotifications === true
                            ? successNotification({title: "saveDialog.saveSuccessTitle", message: "saveDialog.saveSuccessMessage"})
                            : warningNotification(action.showNotifications);
                    };
                    return Observable.merge(
                        Observable.of(
                            isTimeSeriesError ? saveError(tsError?.data || tsError?.message) : saveSuccess(resource),
                            setResource({
                                ...currentResource,
                                ...body,
                                ...resource,
                                ...(isTimeSeriesError && { timeseries: initialTimeseries })
                            }),
                            ...(isTimeSeriesError ? [updateResourceProperties({ timeseries: currentResource?.timeseries })] : []),
                            ...(action.showNotifications || isTimeSeriesError ? [getNotification()] : []),
                            updateResource(resource),
                            ...actions // additional actions to be dispatched
                        ),
                        ...(compactPermissions ? [
                            Observable.defer(() =>
                                updateCompactPermissionsByPk(action.id, cleanCompactPermissions(compactPermissions))
                                    .then(output => ({ resource: currentResource, output, processType: ProcessTypes.PERMISSIONS_RESOURCE }))
                                    .catch((error) => ({ resource: currentResource, error: error?.data?.detail || error?.statusText || error?.message || true, processType: ProcessTypes.PERMISSIONS_RESOURCE }))
                            )
                                .switchMap((payload) => {
                                    return Observable.of(startAsyncProcess(payload));
                                })
                        ] : [])
                    );
                })
                .catch((error) => {
                    return Observable.of(
                        saveError(error.data || error.message),
                        ...(action.showNotifications
                            ? [errorNotification({title: "map.mapError.errorTitle", message: "map.mapError.errorDefault"})]
                            : [])
                    );
                })
                .startWith(savingResource());

        });
export const gnSetMapThumbnail = (action$, store) =>
    action$.ofType(SET_MAP_THUMBNAIL)
        .switchMap((action) => {

            const state = store.getState();
            const currentResource = getResourceData(state);
            const contentType = currentResource?.resource_type || 'map';
            const resourceIDThumbnail = getResourceId(state);

            const body = {
                srid: action.bbox.crs,
                bbox: [ Object.values(action.bbox.bounds)[2],
                    Object.values(action.bbox.bounds)[0],
                    Object.values(action.bbox.bounds)[3],
                    Object.values(action.bbox.bounds)[1]
                ]
            };

            return Observable.defer(() => setMapThumbnail(resourceIDThumbnail, body, contentType))
                .switchMap((res) => {
                    const randomNumber = Math.random();
                    return Observable.of(
                        updateResourceProperties({ ...currentResource, thumbnail_url: `${res.thumbnail_url}?${randomNumber}` }),
                        enableMapThumbnailViewer(false), updateResource({ ...currentResource, thumbnail_url: `${res.thumbnail_url}?${randomNumber}` }),
                        clearSave(),
                        ...([successNotification({ title: "gnviewer.thumbnailsaved", message: "gnviewer.thumbnailsaved" })])

                    );
                })
                .catch((error) => {
                    return Observable.of(
                        saveError(error.data),
                        errorNotification({ title: "gnviewer.thumbnailnotsaved", message: "gnviewer.thumbnailnotsaved" })
                    );
                });
        });
export const gnSaveDirectContent = (action$, store) =>
    action$.ofType(SAVE_DIRECT_CONTENT)
        .switchMap(() => {
            const state = store.getState();
            const mapInfo = mapInfoSelector(state);
            const resourceId = mapInfo?.id || getResourceId(state);
            const { geoLimits } = getPermissionsPayload(state);

            // resource information should be saved in a synchronous manner
            // i.e update resource data followed by permissions
            return Observable.defer(() => axios.all([
                getResourceByPk(resourceId),
                ...(geoLimits
                    ? geoLimits.map((limits) =>
                        limits.features.length === 0
                            ? deleteGeoLimits(resourceId, limits.id, limits.type)
                                .catch(() => ({ error: true, resourceId, limits }))
                            : updateGeoLimits(resourceId, limits.id, limits.type, { features: limits.features })
                                .catch(() => ({ error: true, resourceId, limits }))
                    )
                    : [])
            ]))
                .switchMap(([resource, ...geoLimitsResponses]) => {
                    const geoLimitsErrors = geoLimitsResponses.filter(({ error }) => error);
                    const name = getResourceName(state);
                    const description = getResourceDescription(state);
                    const metadata = {
                        name: (name) ? name : resource?.title,
                        description: (description) ? description : resource?.abstract,
                        extension: resource?.extension,
                        href: resource?.href
                    };
                    return Observable.of(
                        saveContent(
                            resourceId,
                            metadata,
                            false,
                            geoLimitsErrors.length > 0
                                ? {
                                    title: 'gnviewer.warningGeoLimitsSaveTitle',
                                    message: 'gnviewer.warningGeoLimitsSaveMessage'
                                }
                                : true /* showNotification */),
                        resetGeoLimits()
                    );
                })
                .catch((error) => {
                    return Observable.of(
                        saveError(error.data || error.message),
                        errorNotification({title: "map.mapError.errorTitle", message: error?.data?.detail || error?.message || "map.mapError.errorDefault"})
                    );
                })
                .startWith(savingResource());
        });

export const gnWatchStopPermissionsProcess = (action$, store) =>
    action$.ofType(STOP_ASYNC_PROCESS)
        .filter(action => action?.payload?.processType === ProcessTypes.PERMISSIONS_RESOURCE)
        .switchMap((action) => {
            const state = store.getState();
            const resourceId = getResourceId(state);
            if (resourceId !== action?.payload?.resource?.pk) {
                return Observable.empty();
            }
            const isError = action?.payload?.error || action?.payload?.output?.status === ProcessStatus.FAILED;
            if (isError) {
                return Observable.of(errorNotification({
                    title: 'gnviewer.errorCompactPermissionsTitle',
                    message: 'gnviewer.errorCompactPermissionsMessage'
                }));
            }
            // reset permission to remove pending changes
            const compactPermissions = getCompactPermissions(state);
            return Observable.of(setResourceCompactPermissions(compactPermissions));
        });

export const gnWatchStopCopyProcessOnSave = (action$, store) =>
    action$.ofType(STOP_ASYNC_PROCESS)
        .filter(action => action?.payload?.processType === ProcessTypes.COPY_RESOURCE)
        .switchMap((action) => {
            const state = store.getState();
            const resourceId = getResourceId(state);
            const pathname = state?.router?.location?.pathname;
            if (resourceId !== action?.payload?.resource?.pk || pathname.includes('/detail/')) {
                return Observable.empty();
            }
            const isError = action?.payload?.error || action?.payload?.output?.status === ProcessStatus.FAILED;
            if (isError) {
                return Observable.empty();
            }
            const newResourceUuid = action?.payload?.output?.output_params?.output?.uuid;
            if (newResourceUuid === undefined) {
                return Observable.empty();
            }
            return Observable.defer(() => getResourceByUuid(newResourceUuid))
                .switchMap((resource) => {
                    const updatedPayload = {
                        ...action.payload,
                        clonedResourceUrl: parseDevHostname(resource?.detail_url)
                    };
                    return Observable.of(updateAsyncProcess(updatedPayload));
                })
                .catch(() => {
                    return Observable.of(loadingResourceConfig(false));
                })
                .let(wrapStartStop(
                    loadingResourceConfig(true),
                    loadingResourceConfig(false)
                ));
        });

export default {
    gnSaveContent,
    gnSaveDirectContent,
    gnSetMapThumbnail,
    gnWatchStopPermissionsProcess,
    gnWatchStopCopyProcessOnSave
};
