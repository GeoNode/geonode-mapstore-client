/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { connect } from 'react-redux';
import DetailsLocations from '../components/DetailsLocations';
import DetailsAssets from '../components/DetailsAssets';
import DetailsData from '../components/DetailsData';
import DetailsLinkedResources from '../components/DetailsLinkedResources';
import DetailsSettings from '../components/DetailsSettings';
import DetailsShare from '../components/DetailsShare';
import { setResourceExtent, updateResourceProperties, updateResourceExtent, requestDatasetTimeSeries } from '@js/actions/gnresource';
import { show } from '@mapstore/framework/actions/notifications';
import { createSelector } from 'reselect';

const tabComponents = {
    'locations': connect( createSelector([
        state => state?.gnresource?.loadingUpdateResourceExtent
    ], (loadingUpdateResourceExtent) => ({
        loadingUpdateResourceExtent
    })), { onSetExtent: setResourceExtent, onUpdateExtent: updateResourceExtent })(DetailsLocations),
    'relations': DetailsLinkedResources,
    'assets': connect(() => ({}), { onNotify: show })(DetailsAssets),
    'data': connect(createSelector([
        state => state?.gnresource?.timeseriesLoading
    ], (timeseriesLoading) => ({
        timeseriesLoading
    })), {
        onChange: updateResourceProperties,
        onRequestTimeSeries: requestDatasetTimeSeries
    })(DetailsData),
    'share': DetailsShare,
    'settings': connect(() => ({}), { onChange: updateResourceProperties })(DetailsSettings)
};

export default tabComponents;
