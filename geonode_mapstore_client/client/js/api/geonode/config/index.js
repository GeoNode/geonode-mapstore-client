/*
 * Copyright 2021, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import axios from '@mapstore/framework/libs/ajax';
import getPluginsConfig from '@mapstore/framework/observables/config/getPluginsConfig';
import merge from 'lodash/merge';
import mergeWith from 'lodash/mergeWith';
import isArray from 'lodash/isArray';
import isString from 'lodash/isString';
import isObject from 'lodash/isObject';
import castArray from 'lodash/castArray';
import get from 'lodash/get';
import { getGeoNodeConfig } from '@js/utils/APIUtils';

let cache = {};

export const getNewMapConfiguration = (newMapUrl = '/static/mapstore/configs/map.json') => {
    return cache.newMapConfig
        ? new Promise((resolve) => resolve(cache.newMapConfig))
        : axios.get(newMapUrl).then(({ data }) => {
            cache.newMapConfig = data;
            return data;
        })
            .then((newMapConfig) => window.overrideNewMapConfig
                ? window.overrideNewMapConfig(newMapConfig)
                : newMapConfig
            );
};

export const getNewGeoStoryConfig = (newGeoStoryUrl = '/static/mapstore/configs/geostory.json') => {
    return cache.newGeoStoryConfig
        ? new Promise((resolve) => resolve(cache.newGeoStoryConfig))
        : axios.get(newGeoStoryUrl).then(({ data }) => {
            cache.newGeoStoryConfig = data;
            return data;
        })
            .then((newGeoStoryConfig) => window.overrideNewGeoStoryConfig
                ? window.overrideNewGeoStoryConfig(newGeoStoryConfig)
                : newGeoStoryConfig
            );
};

export const getStyleTemplates = (styleTemplatesUrl = '/static/mapstore/configs/styleTemplates.json') => {
    return cache.styleTemplatesConfig
        ? new Promise((resolve) => resolve(cache.styleTemplatesConfig))
        : axios.get(styleTemplatesUrl).then(({ data }) => {
            cache.styleTemplatesConfig = data?.templates;
            return cache.styleTemplatesConfig;
        });
};

/**
 * Apply the `window.__GEONODE_CONFIG__.overridePluginsConfig` hook, if defined, to the plugins configuration
 * used by the context creator of MapViewers.
 * If the hook returns nothing or fails, the original configuration is used.
 * @param {object} pluginsConfig plugins configuration
 * @return {Promise} promise resolving to the overridden plugins configuration
 */
export const applyPluginsConfigOverride = (pluginsConfig) => {
    const { overridePluginsConfig } = getGeoNodeConfig();
    if (typeof overridePluginsConfig !== 'function') {
        return Promise.resolve(pluginsConfig);
    }
    return Promise.resolve()
        .then(() => overridePluginsConfig(pluginsConfig, {
            mergeWith,
            merge,
            isArray,
            isString,
            isObject,
            castArray,
            get
        }))
        .then((overriddenPluginsConfig) => overriddenPluginsConfig || pluginsConfig)
        .catch((error) => {
            console.error('overridePluginsConfig failed, using default plugins configuration', error); // eslint-disable-line no-console
            return pluginsConfig;
        });
};

/**
 * Get the plugins configuration used by the context creator of MapViewers.
 * The configuration is requested from the `/client/pluginsconfig` endpoint (pluginsConfig.json plus the active map extensions),
 * the `window.__GEONODE_CONFIG__.overridePluginsConfig` hook is applied (see `applyPluginsConfigOverride`)
 * and the result is cached, so the request and the hook run only once per page load.
 * @return {Promise} promise resolving to the plugins configuration (an object with a `plugins` array)
 */
export const getDefaultPluginsConfig = () => {
    return cache?.pluginsConfig
        ? Promise.resolve(cache.pluginsConfig)
        : getPluginsConfig('/client/pluginsconfig')
            .then(applyPluginsConfigOverride)
            .then((pluginsConfig) => {
                cache.pluginsConfig = pluginsConfig;
                return pluginsConfig;
            });
};

export default {
    getNewMapConfiguration,
    getNewGeoStoryConfig,
    getStyleTemplates,
    getDefaultPluginsConfig,
    applyPluginsConfigOverride
};
